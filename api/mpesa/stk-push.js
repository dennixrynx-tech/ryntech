// Vercel serverless entry for the M-Pesa STK push endpoint.
// The real handler lives in server.js so `node server.js` (local dev) and
// Vercel run exactly the same code.
const { handleStkPush } = require('../../server/server.js');

module.exports = async function handler(request, response) {
  if (request.method === 'GET' || request.method === 'HEAD') {
    response.statusCode = 200;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Cache-Control', 'no-store');
    response.end(JSON.stringify({ ok: true, warm: true, timestamp: Date.now() }));
    return;
  }
  await handleStkPush(request, response);
};
