// Vercel serverless entry for the M-Pesa STK push endpoint.
// The real handler lives in server.js so `node server.js` (local dev) and
// Vercel run exactly the same code.
const { handleStkPush } = require('../../server/server.js');

module.exports = async function handler(request, response) {
  await handleStkPush(request, response);
};
