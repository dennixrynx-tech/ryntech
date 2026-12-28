const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { normalizePhone, server, transactions } = require('../server/server.js');

test('normalizePhone handles various Kenyan phone number formats', () => {
  assert.equal(normalizePhone('0712345678'), '254712345678');
  assert.equal(normalizePhone('0712 345 678'), '254712345678');
  assert.equal(normalizePhone('+254 712 345 678'), '254712345678');
  assert.equal(normalizePhone('0110123456'), '254110123456');
  assert.equal(normalizePhone('712345678'), '254712345678');
  assert.equal(normalizePhone('110123456'), '254110123456');
  assert.equal(normalizePhone('12345'), null);
  assert.equal(normalizePhone(''), null);
  assert.equal(normalizePhone(null), null);
});

test('.env.example documents the required M-Pesa Till and Store configuration', () => {
  const example = fs.readFileSync(path.join(__dirname, '..', '.env.example'), 'utf8');
  assert.match(example, /MPESA_BUSINESS_SHORT_CODE/);
  assert.match(example, /MPESA_TILL_NUMBER/);
  assert.match(example, /MPESA_PARTY_B/);
  assert.match(example, /MPESA_TRANSACTION_TYPE/);
});

test('handleMpesaCallback handles successful and failed payment callbacks', async () => {
  const testServer = http.createServer(server.listeners('request')[0]);
  await new Promise(resolve => testServer.listen(0, '127.0.0.1', resolve));
  const testPort = testServer.address().port;

  async function postJson(endpoint, data) {
    const res = await fetch(`http://127.0.0.1:${testPort}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return { status: res.status, json: await res.json() };
  }

  try {
    // 1. Success callback
    const successCheckoutId = 'ws_TEST_SUCCESS_' + Date.now();
    const successRes = await postJson('/api/mpesa/callback', {
      Body: {
        stkCallback: {
          MerchantRequestID: 'test-m-1',
          CheckoutRequestID: successCheckoutId,
          ResultCode: 0,
          ResultDesc: 'The service request is processed successfully.',
          CallbackMetadata: {
            Item: [
              { Name: 'Amount', Value: 200 },
              { Name: 'MpesaReceiptNumber', Value: 'QWE123RTY' },
              { Name: 'PhoneNumber', Value: 254712345678 }
            ]
          }
        }
      }
    });

    assert.equal(successRes.status, 200);
    assert.equal(successRes.json.ResultCode, 0);
    const successTx = transactions.get(successCheckoutId);
    assert.equal(successTx.status, 'SUCCESS');
    assert.equal(successTx.receipt, 'QWE123RTY');
    assert.equal(successTx.amount, 200);

    // 2. Failure/Cancelled callback
    const failCheckoutId = 'ws_TEST_CANCEL_' + Date.now();
    const failRes = await postJson('/api/mpesa/callback', {
      Body: {
        stkCallback: {
          MerchantRequestID: 'test-m-2',
          CheckoutRequestID: failCheckoutId,
          ResultCode: 1032,
          ResultDesc: 'Request cancelled by user.'
        }
      }
    });

    assert.equal(failRes.status, 200);
    assert.equal(failRes.json.ResultCode, 0);
    const failTx = transactions.get(failCheckoutId);
    assert.equal(failTx.status, 'FAILED');
    assert.equal(failTx.resultCode, 1032);
    assert.equal(failTx.resultDescription, 'Request cancelled by user.');

    // 3. Invalid callback format
    const invalidRes = await postJson('/api/mpesa/callback', { foo: 'bar' });
    assert.equal(invalidRes.status, 400);
  } finally {
    testServer.close();
  }
});

test('Supabase persistence preserves receivingPhone and status endpoint omits phone numbers', async () => {
  const originalUrl = process.env.SUPABASE_URL;
  const originalKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const originalFetch = global.fetch;

  const checkoutId = 'ws_TEST_SUPA_' + Date.now();
  const dbRows = new Map([
    [checkoutId, {
      checkout_request_id: checkoutId,
      merchant_request_id: 'm-supa-1',
      status: 'PENDING',
      product_type: 'network',
      offer_id: null,
      bundle: '1GB 1Hr',
      amount: 19,
      paying_phone: '254712000001',
      receiving_phone: '254799000002',
      receipt: null,
      result_code: null,
      result_description: null,
      transaction_date: null,
      fulfilled: false,
      fulfilled_at: null
    }]
  ]);

  const seenCalls = [];
  process.env.SUPABASE_URL = 'https://example.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  global.fetch = async (url, options = {}) => {
    const urlStr = String(url);
    if (urlStr.startsWith('https://example.supabase.co/rest/v1/mpesa_transactions')) {
      seenCalls.push({ url: urlStr, method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null });
      if ((options.method || 'GET') === 'GET') {
        const match = urlStr.match(/checkout_request_id=eq\.([^&]+)/);
        const key = match ? decodeURIComponent(match[1]) : null;
        const row = key ? dbRows.get(key) : null;
        return new Response(JSON.stringify(row ? [row] : []), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
      if (options.method === 'POST') {
        const patch = JSON.parse(options.body);
        const existing = dbRows.get(patch.checkout_request_id) || {};
        const merged = { ...existing, ...patch };
        dbRows.set(patch.checkout_request_id, merged);
        return new Response(JSON.stringify([merged]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        });
      }
    }
    return originalFetch(url, options);
  };

  const testServer = http.createServer(server.listeners('request')[0]);
  await new Promise(resolve => testServer.listen(0, '127.0.0.1', resolve));
  const testPort = testServer.address().port;

  try {
    // Callback arrives on a cold serverless instance (not in local Map)
    transactions.delete(checkoutId);
    const cbRes = await originalFetch(`http://127.0.0.1:${testPort}/api/mpesa/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Body: {
          stkCallback: {
            MerchantRequestID: 'm-supa-1',
            CheckoutRequestID: checkoutId,
            ResultCode: 0,
            ResultDesc: 'The service request is processed successfully.',
            CallbackMetadata: {
              Item: [
                { Name: 'Amount', Value: 19 },
                { Name: 'MpesaReceiptNumber', Value: 'SUPA123ABC' },
                { Name: 'PhoneNumber', Value: 254712000001 }
              ]
            }
          }
        }
      })
    });
    assert.equal(cbRes.status, 200);
    const stored = dbRows.get(checkoutId);
    assert.equal(stored.status, 'SUCCESS');
    assert.equal(stored.receipt, 'SUPA123ABC');
    assert.equal(stored.paying_phone, '254712000001');
    assert.equal(stored.receiving_phone, '254799000002');
    assert.ok(seenCalls.some(call => call.method === 'POST'));

    // Status check on another cold serverless instance returns public view only
    transactions.delete(checkoutId);
    const statusRes = await originalFetch(`http://127.0.0.1:${testPort}/api/mpesa/status/${checkoutId}`);
    assert.equal(statusRes.status, 200);
    const statusJson = await statusRes.json();
    assert.equal(statusJson.status, 'SUCCESS');
    assert.equal(statusJson.receipt, 'SUPA123ABC');
    assert.equal(statusJson.amount, 19);
    assert.equal(statusJson.bundle, '1GB 1Hr');
    assert.equal('payingPhone' in statusJson, false);
    assert.equal('receivingPhone' in statusJson, false);
    assert.equal('phone' in statusJson, false);
  } finally {
    global.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = originalKey;
    testServer.close();
  }
});
