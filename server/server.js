const http = require('node:http');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const wifiOffers = require('../public/wifi-offers.json');
const networkOffers = require('../public/network-offers.json');

const projectRoot = path.resolve(__dirname, '..');
const root = path.join(projectRoot, 'public');
const port = Number(process.env.PORT || 5000);
const transactions = new Map();
const routeAliases = {
  '/home': '/index.html',
  '/founder': '/founder.html',
  '/ryncorp-home': '/ryncorp-home.html',
  '/proteus-projects': '/proteus-projects.html',
  '/ryncorp-wifi': '/ryncorp-wifi.html',
  '/network-offers': '/network-offers.html',
  '/network-payment': '/network-payment.html',
  '/exchange': '/exchange.html',
  '/terms': '/terms.html',
  '/privacy': '/privacy.html',
  '/refund-support': '/refund-support.html',
  '/wifi-offers': '/wifi-offers.html',
  '/wifi-installation': '/wifi-installation.html',
  '/wifi-help': '/wifi-help.html',
  '/wifi-devices': '/wifi-devices.html',
  '/wifi-rewards': '/wifi-rewards.html',
  '/web-development-request': '/web-development-request.html',
  '/admin': '/admin.html'
};

const ipRateBuckets = new Map();
const phoneRateBuckets = new Map();
const IP_RATE_LIMIT = { max: 8, windowMs: 10 * 60 * 1000 };
const PHONE_RATE_LIMIT = { max: 4, windowMs: 5 * 60 * 1000 };

function pruneAndRecord(buckets, key, { max, windowMs }) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (buckets.get(key) || []).filter(ts => ts > cutoff);
  if (recent.length >= max) {
    buckets.set(key, recent);
    const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  recent.push(now);
  buckets.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(request) {
  const forwarded = String(request.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || request.socket?.remoteAddress || 'unknown';
}

function checkStkRateLimit(ip, phone) {
  const ipCheck = pruneAndRecord(ipRateBuckets, String(ip || 'unknown'), IP_RATE_LIMIT);
  if (!ipCheck.allowed) return ipCheck;
  if (phone) {
    return pruneAndRecord(phoneRateBuckets, String(phone), PHONE_RATE_LIMIT);
  }
  return { allowed: true, retryAfterSec: 0 };
}

function resetRateLimits() {
  ipRateBuckets.clear();
  phoneRateBuckets.clear();
}

function normalizeBundleLabel(label) {
  return String(label || '')
    .toLowerCase()
    .replace(/[·–—-]/g, ' ')
    .replace(/[^a-z0-9+]+/g, ' ')
    .trim();
}

function findNetworkOffer(offerId, bundleLabel, requestedAmount) {
  if (offerId) {
    const byId = networkOffers.find(offer => offer.id === offerId);
    if (byId) return byId;
    return null;
  }
  const normalizedInput = normalizeBundleLabel(bundleLabel);
  if (!normalizedInput) return null;
  const matches = networkOffers.filter(offer => {
    const full = normalizeBundleLabel(`${offer.name} ${offer.validity}`);
    const shortName = normalizeBundleLabel(offer.name);
    return normalizedInput === full || normalizedInput === shortName;
  });
  if (matches.length === 1) return matches[0];
  if (matches.length > 1 && Number.isInteger(requestedAmount)) {
    return matches.find(offer => offer.price === requestedAmount) || null;
  }
  return null;
}

function verifyAdminToken(request) {
  const configured = String(process.env.ADMIN_DASHBOARD_TOKEN || '').trim();
  if (!configured) {
    return { ok: false, status: 503, message: 'Admin dashboard is not configured. Set ADMIN_DASHBOARD_TOKEN in server environment.' };
  }
  const authHeader = String(request.headers?.authorization || '');
  const bearer = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const provided = bearer || String(request.headers?.['x-admin-token'] || '').trim();
  if (!provided) {
    return { ok: false, status: 401, message: 'Missing admin token.' };
  }
  const expectedHash = crypto.createHash('sha256').update(configured).digest();
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  if (!crypto.timingSafeEqual(expectedHash, providedHash)) {
    return { ok: false, status: 401, message: 'Invalid admin token.' };
  }
  return { ok: true };
}

function loadEnvFile() {
  const envPath = path.join(projectRoot, '.env');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator < 1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile();

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.apk': 'application/vnd.android.package-archive'
};

// Only site files are published. The server runs from the project root, so
// without this guard it also serves the source, tests, git history and .env.
const publicFileExtensions = new Set([
  '.html', '.css', '.js', '.mjs', '.json', '.xml', '.webmanifest',
  '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.avif',
  '.pdf', '.vcf', '.apk', '.mp4', '.webm', '.mp3', '.txt',
  '.woff', '.woff2', '.ttf'
]);

const privateDirectories = new Set(['node_modules', 'tests', 'android', 'supabase', 'www']);

const privateFiles = new Set([
  'server.js', 'package.json', 'package-lock.json', 'opencode.json',
  'capacitor.config.json', 'render.yaml', 'readme.md', 'context.md'
]);

function isPrivateRequest(relativePath, filePath) {
  const normalized = relativePath.toLowerCase().replace(/\\/g, '/');
  const segments = normalized.split('/');
  if (segments.some(segment => segment === '' || segment.startsWith('.'))) return true;
  if (privateDirectories.has(segments[0])) return true;
  if (privateFiles.has(normalized)) return true;
  return !publicFileExtensions.has(path.extname(filePath).toLowerCase());
}

function sendNotFound(response) {
  fs.readFile(path.join(root, '404.html'), (error, content) => {
    if (error) {
      sendJson(response, 404, { success: false, message: 'Page not found.' });
      return;
    }
    response.writeHead(404, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache'
    });
    response.end(content);
  });
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  response.end(JSON.stringify(payload));
}

function readJson(request) {
  if (request.body && typeof request.body === 'object') {
    return Promise.resolve(request.body);
  }
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', chunk => {
      body += chunk;
      if (body.length > 65536) {
        reject(new Error('Request body is too large.'));
        request.destroy();
      }
    });
    request.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error('Invalid JSON request.'));
      }
    });
  });
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) return digits;
  if (digits.startsWith('0') && digits.length === 10) return `254${digits.slice(1)}`;
  if (digits.startsWith('7') || digits.startsWith('1')) {
    if (digits.length === 9) return `254${digits}`;
  }
  return null;
}

function darajaUrls() {
  const sandbox = (process.env.MPESA_ENV || 'sandbox').toLowerCase() !== 'production';
  return {
    oauth: sandbox
      ? 'https://sandbox.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials'
      : 'https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials',
    stk: sandbox
      ? 'https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest'
      : 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest',
    query: sandbox
      ? 'https://sandbox.safaricom.co.ke/mpesa/stkpushquery/v1/query'
      : 'https://api.safaricom.co.ke/mpesa/stkpushquery/v1/query'
  };
}

let cachedAccessToken = null;
let cachedAccessTokenExpiresAt = 0;

async function getAccessToken() {
  if (cachedAccessToken && Date.now() < cachedAccessTokenExpiresAt) {
    return cachedAccessToken;
  }
  const urls = darajaUrls();
  const credentials = Buffer.from(
    `${process.env.MPESA_CONSUMER_KEY}:${process.env.MPESA_CONSUMER_SECRET}`
  ).toString('base64');
  const response = await fetch(urls.oauth, {
    headers: { Authorization: `Basic ${credentials}` }
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) {
    throw new Error(data.errorMessage || data.error || 'Could not authenticate with Safaricom Daraja.');
  }
  const expiresInSec = Number(data.expires_in || 3599);
  cachedAccessToken = data.access_token;
  cachedAccessTokenExpiresAt = Date.now() + Math.max(60, expiresInSec - 60) * 1000;
  return data.access_token;
}

function timestampNow() {
  const now = new Date();
  const pad = value => String(value).padStart(2, '0');
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

function supabaseConfig() {
  const url = String(process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) return null;
  return { url, serviceKey };
}

function recordToDbRow(checkoutRequestId, record) {
  const row = { checkout_request_id: checkoutRequestId };
  if (record.merchantRequestId !== undefined) row.merchant_request_id = record.merchantRequestId;
  if (record.status !== undefined) row.status = record.status;
  if (record.productType !== undefined) row.product_type = record.productType;
  if (record.offerId !== undefined) row.offer_id = record.offerId;
  if (record.bundle !== undefined) row.bundle = record.bundle;
  if (record.amount !== undefined && record.amount !== null) row.amount = Number(record.amount);
  const paying = record.payingPhone !== undefined ? record.payingPhone : record.phone;
  if (paying !== undefined) row.paying_phone = paying;
  if (record.receivingPhone !== undefined) row.receiving_phone = record.receivingPhone;
  if (record.receipt !== undefined) row.receipt = record.receipt;
  if (record.resultCode !== undefined) row.result_code = Number(record.resultCode);
  if (record.resultDescription !== undefined) row.result_description = record.resultDescription;
  if (record.transactionDate !== undefined) row.transaction_date = String(record.transactionDate);
  if (record.fulfilled !== undefined) row.fulfilled = Boolean(record.fulfilled);
  if (record.fulfilledAt !== undefined) row.fulfilled_at = record.fulfilledAt;
  return row;
}

function dbRowToRecord(row) {
  return {
    checkoutRequestId: row.checkout_request_id,
    merchantRequestId: row.merchant_request_id || null,
    status: row.status || 'PENDING',
    productType: row.product_type || 'network',
    offerId: row.offer_id || null,
    bundle: row.bundle || 'RynCorp Internet Bundle',
    amount: row.amount ?? null,
    phone: row.paying_phone || null,
    payingPhone: row.paying_phone || null,
    receivingPhone: row.receiving_phone || null,
    receipt: row.receipt || null,
    resultCode: row.result_code ?? null,
    resultDescription: row.result_description || null,
    transactionDate: row.transaction_date || null,
    fulfilled: Boolean(row.fulfilled),
    fulfilledAt: row.fulfilled_at || null,
    createdAt: row.created_at || null,
    updatedAt: row.updated_at || null
  };
}

async function saveTransaction(checkoutRequestId, record) {
  if (!checkoutRequestId) return record;
  const existing = transactions.get(checkoutRequestId) || {};
  const merged = { ...existing, ...record, checkoutRequestId };
  transactions.set(checkoutRequestId, merged);

  const cfg = supabaseConfig();
  if (!cfg) return merged;

  try {
    const dbRow = recordToDbRow(checkoutRequestId, record);
    const res = await fetch(`${cfg.url}/rest/v1/mpesa_transactions?on_conflict=checkout_request_id`, {
      method: 'POST',
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify(dbRow)
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows[0]) {
        const persisted = dbRowToRecord(rows[0]);
        transactions.set(checkoutRequestId, persisted);
        return persisted;
      }
    } else {
      console.error('Supabase saveTransaction error:', res.status, await res.text());
    }
  } catch (error) {
    console.error('Supabase saveTransaction failed:', error);
  }

  return merged;
}

async function loadTransaction(checkoutRequestId) {
  if (!checkoutRequestId) return null;
  const cfg = supabaseConfig();
  if (cfg) {
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/mpesa_transactions?checkout_request_id=eq.${encodeURIComponent(checkoutRequestId)}&select=*&limit=1`,
        {
          headers: {
            apikey: cfg.serviceKey,
            Authorization: `Bearer ${cfg.serviceKey}`
          }
        }
      );
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows[0]) {
          const loaded = dbRowToRecord(rows[0]);
          transactions.set(checkoutRequestId, loaded);
          return loaded;
        }
      } else {
        console.error('Supabase loadTransaction error:', res.status, await res.text());
      }
    } catch (error) {
      console.error('Supabase loadTransaction failed:', error);
    }
  }

  return transactions.get(checkoutRequestId) || null;
}

function publicTransactionView(record) {
  return {
    checkoutRequestId: record.checkoutRequestId,
    status: record.status || 'PENDING',
    receipt: record.receipt || null,
    amount: record.amount ?? null,
    bundle: record.bundle || null,
    resultCode: record.resultCode ?? null,
    resultDescription: record.resultDescription || null
  };
}

async function handleStkPush(request, response) {
  try {
    const body = await readJson(request);
    const phone = normalizePhone(body.payingPhone || body.phone);
    const receivingPhone = normalizePhone(body.receivingPhone) || phone;
    const isWifiPurchase = body.productType === 'wifi';
    const wifiOffer = isWifiPurchase
      ? wifiOffers.find(offer => offer.id === body.offerId)
      : null;
    if (isWifiPurchase && !wifiOffer) {
      sendJson(response, 400, { success: false, message: 'Choose a valid RynCorp WiFi bundle.' });
      return;
    }
    const requestedAmount = Number(body.amount);
    const networkOffer = isWifiPurchase
      ? null
      : findNetworkOffer(body.offerId, body.bundle, requestedAmount);
    if (!isWifiPurchase && !networkOffer) {
      sendJson(response, 400, { success: false, message: 'Choose a valid RynCorp Network Solutions bundle.' });
      return;
    }
    const amount = isWifiPurchase ? wifiOffer.price : networkOffer.price;
    const bundle = isWifiPurchase
      ? `RynCorp WiFi ${wifiOffer.name} (${wifiOffer.duration})`
      : `${networkOffer.name} - ${networkOffer.validity}`.slice(0, 80);

    if (!phone) {
      sendJson(response, 400, { success: false, message: 'Enter a valid Kenyan M-Pesa phone number.' });
      return;
    }
    if (!Number.isInteger(amount) || amount < 1 || amount > 70000) {
      sendJson(response, 400, { success: false, message: 'Enter a valid payment amount.' });
      return;
    }
    const rateCheck = checkStkRateLimit(getClientIp(request), phone);
    if (!rateCheck.allowed) {
      response.writeHead(429, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': String(rateCheck.retryAfterSec)
      });
      response.end(JSON.stringify({
        success: false,
        message: 'Too many payment requests. Please wait a minute and try again.'
      }));
      return;
    }
    if (!process.env.MPESA_CONSUMER_KEY || !process.env.MPESA_CONSUMER_SECRET ||
      !process.env.MPESA_PASSKEY || !process.env.MPESA_BUSINESS_SHORT_CODE) {
      sendJson(response, 503, {
        success: false,
        message: 'M-Pesa is not configured yet. Add Daraja credentials to the server environment.'
      });
      return;
    }

    const callbackUrl = process.env.MPESA_CALLBACK_URL;
    if (!callbackUrl) {
      sendJson(response, 503, {
        success: false,
        message: 'M-Pesa callback URL is not configured.'
      });
      return;
    }

    const timestamp = timestampNow();
    const shortCode = process.env.MPESA_BUSINESS_SHORT_CODE;
    const partyB = process.env.MPESA_PARTY_B || process.env.MPESA_TILL_NUMBER || shortCode;
    const password = Buffer.from(`${shortCode}${process.env.MPESA_PASSKEY}${timestamp}`).toString('base64');
    const accessToken = await getAccessToken();
    const urls = darajaUrls();

    const darajaResponse = await fetch(urls.stk, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        BusinessShortCode: shortCode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: process.env.MPESA_TRANSACTION_TYPE || 'CustomerBuyGoodsOnline',
        Amount: amount,
        PartyA: phone,
        PartyB: partyB,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: isWifiPurchase ? 'RYNWIFI' : (process.env.MPESA_ACCOUNT_REFERENCE || 'RYNCORP'),
        TransactionDesc: bundle
      })
    });

    const data = await darajaResponse.json();
    if (!darajaResponse.ok || data.errorCode) {
      sendJson(response, 502, {
        success: false,
        message: data.errorMessage || data.ResponseDescription || 'Safaricom rejected the payment request.'
      });
      return;
    }

    const checkoutRequestId = data.CheckoutRequestID;
    if (checkoutRequestId) {
      await saveTransaction(checkoutRequestId, {
        merchantRequestId: data.MerchantRequestID || null,
        status: 'PENDING',
        receipt: null,
        bundle,
        productType: isWifiPurchase ? 'wifi' : 'network',
        offerId: isWifiPurchase ? wifiOffer.id : networkOffer.id,
        amount,
        phone,
        payingPhone: phone,
        receivingPhone,
        fulfilled: false,
        createdAt: new Date().toISOString()
      });
    }

    sendJson(response, 200, {
      success: true,
      message: data.CustomerMessage || 'Check your phone and enter your M-Pesa PIN.',
      checkoutRequestId
    });
  } catch (error) {
    console.error('M-Pesa STK push failed:', error);
    sendJson(response, 500, { success: false, message: 'Could not start the M-Pesa payment.' });
  }
}

async function checkTransactionStatus(checkoutRequestId) {
  let record = await loadTransaction(checkoutRequestId);
  if (!record) {
    record = { status: 'PENDING', checkoutRequestId };
  }

  if (record.status !== 'PENDING') {
    return publicTransactionView(record);
  }

  try {
    const urls = darajaUrls();
    const timestamp = timestampNow();
    const shortCode = process.env.MPESA_BUSINESS_SHORT_CODE;
    const password = Buffer.from(`${shortCode}${process.env.MPESA_PASSKEY}${timestamp}`).toString('base64');
    const accessToken = await getAccessToken();

    const queryResponse = await fetch(urls.query, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        BusinessShortCode: shortCode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId
      })
    });

    const queryData = await queryResponse.json();
    if (queryData && queryData.ResultCode !== undefined) {
      const code = Number(queryData.ResultCode);
      record = await saveTransaction(checkoutRequestId, {
        resultCode: code,
        resultDescription: queryData.ResultDesc,
        status: code === 0 ? 'SUCCESS' : 'FAILED'
      });
    }
  } catch (error) {
    console.error('M-Pesa STK status query error:', error);
  }

  return publicTransactionView(record);
}

async function handleMpesaCallback(request, response) {
  try {
    const body = await readJson(request);
    const callback = body.Body && body.Body.stkCallback;
    if (!callback || !callback.CheckoutRequestID) {
      sendJson(response, 400, { success: false, message: 'Invalid Safaricom callback.' });
      return;
    }

    const existing = await loadTransaction(callback.CheckoutRequestID);
    const patch = {
      merchantRequestId: callback.MerchantRequestID || existing?.merchantRequestId || null,
      status: Number(callback.ResultCode) === 0 ? 'SUCCESS' : 'FAILED',
      resultCode: Number(callback.ResultCode),
      resultDescription: callback.ResultDesc
    };
    if (!existing) {
      patch.bundle = 'RynCorp Internet Bundle';
    }

    if (Array.isArray(callback.CallbackMetadata?.Item)) {
      const metadata = Object.fromEntries(
        callback.CallbackMetadata.Item
          .filter(item => item && item.Name)
          .map(item => [item.Name, item.Value])
      );
      if (metadata.MpesaReceiptNumber) patch.receipt = metadata.MpesaReceiptNumber;
      if (metadata.Amount) patch.amount = Number(metadata.Amount);
      if (metadata.PhoneNumber) {
        const paying = String(metadata.PhoneNumber);
        patch.phone = paying;
        patch.payingPhone = paying;
        if (!existing?.receivingPhone) {
          patch.receivingPhone = paying;
        }
      }
      if (metadata.TransactionDate) patch.transactionDate = String(metadata.TransactionDate);
    }

    await saveTransaction(callback.CheckoutRequestID, patch);
    sendJson(response, 200, { ResultCode: 0, ResultDesc: 'Callback received successfully' });
  } catch {
    sendJson(response, 400, { success: false, message: 'Invalid callback JSON.' });
  }
}

async function handleAdminOrders(request, response) {
  if (request.method !== 'GET') {
    sendJson(response, 405, { success: false, message: 'Method not allowed.' });
    return;
  }
  const auth = verifyAdminToken(request);
  if (!auth.ok) {
    sendJson(response, auth.status, { success: false, message: auth.message });
    return;
  }

  const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  const limit = Math.min(500, Math.max(1, Number(requestUrl.searchParams.get('limit') || 150)));
  let orders = [];
  let source = 'memory';

  const cfg = supabaseConfig();
  if (cfg) {
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/mpesa_transactions?select=*&order=created_at.desc&limit=${limit}`,
        {
          headers: {
            apikey: cfg.serviceKey,
            Authorization: `Bearer ${cfg.serviceKey}`
          }
        }
      );
      if (res.ok) {
        const rows = await res.json();
        orders = Array.isArray(rows) ? rows.map(dbRowToRecord) : [];
        source = 'supabase';
      } else {
        console.error('Supabase handleAdminOrders error:', res.status, await res.text());
      }
    } catch (error) {
      console.error('Supabase handleAdminOrders failed:', error);
    }
  }

  if (source === 'memory') {
    orders = Array.from(transactions.values())
      .map(record => ({ ...record }))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, limit);
  }

  const summary = {
    total: orders.length,
    paid: 0,
    pending: 0,
    failed: 0,
    unfulfilledPaid: 0,
    revenuePaid: 0
  };
  for (const order of orders) {
    if (order.status === 'SUCCESS') {
      summary.paid += 1;
      summary.revenuePaid += Number(order.amount || 0);
      if (!order.fulfilled) summary.unfulfilledPaid += 1;
    } else if (order.status === 'FAILED') {
      summary.failed += 1;
    } else {
      summary.pending += 1;
    }
  }

  sendJson(response, 200, { success: true, source, summary, orders });
}

async function handleAdminFulfill(request, response) {
  if (request.method !== 'POST') {
    sendJson(response, 405, { success: false, message: 'Method not allowed.' });
    return;
  }
  const auth = verifyAdminToken(request);
  if (!auth.ok) {
    sendJson(response, auth.status, { success: false, message: auth.message });
    return;
  }

  try {
    const body = await readJson(request);
    const checkoutRequestId = String(body.checkoutRequestId || '').trim();
    if (!checkoutRequestId) {
      sendJson(response, 400, { success: false, message: 'Missing checkoutRequestId.' });
      return;
    }
    const existing = await loadTransaction(checkoutRequestId);
    if (!existing) {
      sendJson(response, 404, { success: false, message: 'Order not found.' });
      return;
    }
    const fulfilled = Boolean(body.fulfilled);
    const updated = await saveTransaction(checkoutRequestId, {
      fulfilled,
      fulfilledAt: fulfilled ? new Date().toISOString() : null
    });
    sendJson(response, 200, { success: true, order: updated });
  } catch {
    sendJson(response, 400, { success: false, message: 'Invalid JSON request.' });
  }
}

async function handleRequest(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

  if (request.method === 'POST' && requestUrl.pathname === '/api/mpesa/stk-push') {
    await handleStkPush(request, response);
    return;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/mpesa/callback') {
    await handleMpesaCallback(request, response);
    return;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/admin/orders') {
    await handleAdminOrders(request, response);
    return;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/admin/orders/fulfill') {
    await handleAdminFulfill(request, response);
    return;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/health') {
    sendJson(response, 200, { ok: true, timestamp: Date.now() });
    return;
  }

  if (request.method === 'GET' && requestUrl.pathname.startsWith('/api/mpesa/status/')) {
    const checkoutRequestId = decodeURIComponent(requestUrl.pathname.split('/').pop());
    const transaction = await checkTransactionStatus(checkoutRequestId);
    sendJson(response, 200, transaction || { status: 'UNKNOWN' });
    return;
  }

  if (request.method === 'POST') {
    sendJson(response, 404, { success: false, message: 'Endpoint not found.' });
    return;
  }

  let relativePath = decodeURIComponent(requestUrl.pathname);
  const cleanRoute = relativePath.length > 1 ? relativePath.replace(/\/+$/, '') : relativePath;
  if (routeAliases[cleanRoute]) relativePath = routeAliases[cleanRoute];
  if (relativePath === '/') relativePath = '/index.html';
  if (relativePath.endsWith('/')) relativePath += 'index.html';

  const cleanRelativePath = relativePath.replace(/^\/+/, '');
  const filePath = path.resolve(root, cleanRelativePath);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    sendJson(response, 403, { success: false, message: 'Forbidden.' });
    return;
  }

  if (isPrivateRequest(cleanRelativePath, filePath)) {
    sendNotFound(response);
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        sendNotFound(response);
        return;
      }
      sendJson(response, 500, { success: false, message: 'Could not read the requested file.' });
      return;
    }

    response.writeHead(200, {
      'Content-Type': mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    response.end(content);
  });
}

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.listen(port, '0.0.0.0', () => {
    console.log(`RynCorp site server running at http://localhost:${port}`);
  });
}

module.exports = {
  server,
  handleRequest,
  handleStkPush,
  handleMpesaCallback,
  handleAdminOrders,
  handleAdminFulfill,
  checkTransactionStatus,
  findNetworkOffer,
  checkStkRateLimit,
  resetRateLimits,
  sendJson,
  normalizePhone,
  darajaUrls,
  timestampNow,
  transactions
};
