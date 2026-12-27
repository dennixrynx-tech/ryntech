const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const wifiOffers = require('../public/wifi-offers.json');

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
  '/web-development-request': '/web-development-request.html'
};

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

async function handleStkPush(request, response) {
  try {
    const body = await readJson(request);
    const phone = normalizePhone(body.phone);
    const isWifiPurchase = body.productType === 'wifi';
    const wifiOffer = isWifiPurchase
      ? wifiOffers.find(offer => offer.id === body.offerId)
      : null;
    if (isWifiPurchase && !wifiOffer) {
      sendJson(response, 400, { success: false, message: 'Choose a valid RynCorp WiFi bundle.' });
      return;
    }
    const amount = isWifiPurchase ? wifiOffer.price : Number(body.amount);
    const bundle = isWifiPurchase
      ? `RynCorp WiFi ${wifiOffer.name} (${wifiOffer.duration})`
      : String(body.bundle || 'RynCorp Internet Bundle').slice(0, 80);

    if (!phone) {
      sendJson(response, 400, { success: false, message: 'Enter a valid Kenyan M-Pesa phone number.' });
      return;
    }
    if (!Number.isInteger(amount) || amount < 1 || amount > 70000) {
      sendJson(response, 400, { success: false, message: 'Enter a valid payment amount.' });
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
      transactions.set(checkoutRequestId, {
        status: 'PENDING',
        receipt: null,
        bundle,
        productType: isWifiPurchase ? 'wifi' : 'network',
        offerId: wifiOffer ? wifiOffer.id : null,
        amount,
        phone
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
  let record = transactions.get(checkoutRequestId);
  if (!record) {
    record = { status: 'PENDING', checkoutRequestId };
  }

  if (record.status !== 'PENDING') {
    return record;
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
      record.resultCode = code;
      record.resultDescription = queryData.ResultDesc;
      record.status = code === 0 ? 'SUCCESS' : 'FAILED';
      transactions.set(checkoutRequestId, record);
    }
  } catch (error) {
    console.error('M-Pesa STK status query error:', error);
  }

  return record;
}

function handleMpesaCallback(request, response) {
  readJson(request).then(body => {
    const callback = body.Body && body.Body.stkCallback;
    if (!callback || !callback.CheckoutRequestID) {
      sendJson(response, 400, { success: false, message: 'Invalid Safaricom callback.' });
      return;
    }

    let record = transactions.get(callback.CheckoutRequestID);
    if (!record) {
      record = {
        checkoutRequestId: callback.CheckoutRequestID,
        bundle: 'RynCorp Internet Bundle'
      };
    }

    record.status = callback.ResultCode === 0 ? 'SUCCESS' : 'FAILED';
    record.resultCode = callback.ResultCode;
    record.resultDescription = callback.ResultDesc;

    if (Array.isArray(callback.CallbackMetadata?.Item)) {
      const metadata = Object.fromEntries(
        callback.CallbackMetadata.Item
          .filter(item => item && item.Name)
          .map(item => [item.Name, item.Value])
      );
      record.receipt = metadata.MpesaReceiptNumber || record.receipt || null;
      if (metadata.Amount) record.amount = metadata.Amount;
      if (metadata.PhoneNumber) record.phone = String(metadata.PhoneNumber);
      if (metadata.TransactionDate) record.transactionDate = metadata.TransactionDate;
    }

    transactions.set(callback.CheckoutRequestID, record);
    sendJson(response, 200, { ResultCode: 0, ResultDesc: 'Callback received successfully' });
  }).catch(() => sendJson(response, 400, { success: false, message: 'Invalid callback JSON.' }));
}

async function handleRequest(request, response) {
  const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

  if (request.method === 'POST' && requestUrl.pathname === '/api/mpesa/stk-push') {
    await handleStkPush(request, response);
    return;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/mpesa/callback') {
    handleMpesaCallback(request, response);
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
  checkTransactionStatus,
  sendJson,
  normalizePhone,
  darajaUrls,
  timestampNow,
  transactions
};
