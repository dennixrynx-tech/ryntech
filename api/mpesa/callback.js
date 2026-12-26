// Vercel serverless entry for the Safaricom M-Pesa callback.
const { handleMpesaCallback } = require('../../server/server.js');

module.exports = function handler(request, response) {
  handleMpesaCallback(request, response);
};
