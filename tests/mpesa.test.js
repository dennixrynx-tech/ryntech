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
