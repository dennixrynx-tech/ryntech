const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const wifiOffers = require('./wifi-offers.json');

const root = __dirname;
const port = Number(process.env.PORT || 5000);
const transactions = new Map();

function loadEnvFile() {
  const envPath = path.join(root, '.env');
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
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4'
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  response.end(JSON.stringify(payload));
}

function readJson(request) {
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

async function getAccessToken() {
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

function wifiOtpConfig() {
  return {
    supabaseUrl: (process.env.SUPABASE_URL || '').replace(/\/$/, ''),
    anonKey: process.env.SUPABASE_ANON_KEY || '',
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
    twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
    twilioVerifyServiceSid: process.env.TWILIO_VERIFY_SERVICE_SID || ''
  };
}

async function handleWifiPasswordOtp(request, response) {
  let body;
  try {
    body = await readJson(request);
  } catch {
    sendJson(response, 400, { success: false, message: 'Invalid request.' });
    return;
  }

  const config = wifiOtpConfig();
  if (!config.supabaseUrl || !config.anonKey || !config.serviceRoleKey
      || !config.twilioAccountSid || !config.twilioAuthToken || !config.twilioVerifyServiceSid) {
    sendJson(response, 503, { success: false, message: 'SMS password verification is not configured yet.' });
    return;
  }

  const authorization = request.headers.authorization || '';
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    sendJson(response, 401, { success: false, message: 'Sign in again before changing your password.' });
    return;
  }

  try {
    const userResponse = await fetch(`${config.supabaseUrl}/auth/v1/user`, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` }
    });
    if (!userResponse.ok) {
      sendJson(response, 401, { success: false, message: 'Your session expired. Sign in again.' });
      return;
    }
    const user = await userResponse.json();
    const profileUrl = new URL(`${config.supabaseUrl}/rest/v1/wifi_profiles`);
    profileUrl.searchParams.set('select', 'phone');
    profileUrl.searchParams.set('id', `eq.${user.id}`);
    const profileResponse = await fetch(profileUrl, {
      headers: { apikey: config.anonKey, Authorization: `Bearer ${accessToken}` }
    });
    if (!profileResponse.ok) {
      sendJson(response, 502, { success: false, message: 'Could not load your registered phone number.' });
      return;
    }
    const profiles = await profileResponse.json();
    const phoneDigits = normalizePhone(profiles[0]?.phone);
    if (!phoneDigits) {
      sendJson(response, 400, { success: false, message: 'Your registered phone number is missing or invalid. Contact support to update it.' });
      return;
    }
    const phone = `+${phoneDigits}`;
    const twilioBase = `https://verify.twilio.com/v2/Services/${encodeURIComponent(config.twilioVerifyServiceSid)}`;
    const twilioHeaders = {
      Authorization: `Basic ${Buffer.from(`${config.twilioAccountSid}:${config.twilioAuthToken}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    };

    if (body.action === 'send') {
      const verificationResponse = await fetch(`${twilioBase}/Verifications`, {
        method: 'POST',
        headers: twilioHeaders,
        body: new URLSearchParams({ To: phone, Channel: 'sms' })
      });
      if (!verificationResponse.ok) {
        console.error('Twilio Verify could not send WiFi password OTP:', await verificationResponse.text());
        sendJson(response, 502, { success: false, message: 'Could not send the SMS code. Check the phone number and try again.' });
        return;
      }
      const maskedPhone = `${phone.slice(0, 5)}••••${phone.slice(-2)}`;
      sendJson(response, 200, { success: true, phone: maskedPhone });
      return;
    }

    if (body.action !== 'verify' || !/^\d{6}$/.test(String(body.code || ''))
        || typeof body.password !== 'string' || body.password.length < 8) {
      sendJson(response, 400, { success: false, message: 'Enter the six-digit code and a password of at least eight characters.' });
      return;
    }
    const checkResponse = await fetch(`${twilioBase}/VerificationCheck`, {
      method: 'POST',
      headers: twilioHeaders,
      body: new URLSearchParams({ To: phone, Code: body.code })
    });
    const check = await checkResponse.json().catch(() => ({}));
    if (!checkResponse.ok || check.status !== 'approved') {
      sendJson(response, 400, { success: false, message: 'That SMS code is invalid or expired. Request a new code and try again.' });
      return;
    }

    const updateResponse = await fetch(`${config.supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
      method: 'PUT',
      headers: {
        apikey: config.serviceRoleKey,
        Authorization: `Bearer ${config.serviceRoleKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ password: body.password })
    });
    if (!updateResponse.ok) {
      console.error('Supabase rejected a verified WiFi password update:', await updateResponse.text());
      sendJson(response, 502, { success: false, message: 'The code was accepted, but the password could not be updated. Please try again.' });
      return;
    }
    sendJson(response, 200, { success: true });
  } catch (error) {
    console.error('WiFi SMS password verification failed:', error);
    sendJson(response, 502, { success: false, message: 'The verification service could not be reached. Please try again.' });
  }
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

  if (request.method === 'POST' && requestUrl.pathname === '/api/wifi/password-otp') {
    await handleWifiPasswordOtp(request, response);
    return;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/mpesa/stk-push') {
    await handleStkPush(request, response);
    return;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/mpesa/callback') {
    handleMpesaCallback(request, response);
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
  if (relativePath === '/') relativePath = '/index.html';
  if (relativePath.endsWith('/')) relativePath += 'index.html';

  const cleanRelativePath = relativePath.replace(/^\/+/, '');
  const filePath = path.resolve(root, cleanRelativePath);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    sendJson(response, 403, { success: false, message: 'Forbidden.' });
    return;
  }

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        fs.readFile(path.join(root, 'index.html'), (indexError, indexContent) => {
          if (indexError) {
            sendJson(response, 404, { success: false, message: 'Page not found.' });
            return;
          }
          response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          response.end(indexContent);
        });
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
});

if (require.main === module) {
  server.listen(port, '0.0.0.0', () => {
    console.log(`RynCorp site server running at http://localhost:${port}`);
  });
}

module.exports = {
  server,
  normalizePhone,
  darajaUrls,
  timestampNow,
  transactions
};
