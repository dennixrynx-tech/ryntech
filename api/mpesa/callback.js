// Vercel serverless entry for the Safaricom M-Pesa callback.
const { handleMpesaCallback } = require('../../server/server.js');

module.exports = async function handler(request, response) {
  await handleMpesaCallback(request, response);
};
