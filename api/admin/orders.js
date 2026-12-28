// Vercel serverless entry for protected admin order listings.
const { handleAdminOrders } = require('../../server/server.js');

module.exports = async function handler(request, response) {
  await handleAdminOrders(request, response);
};
