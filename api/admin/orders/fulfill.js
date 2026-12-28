// Vercel serverless entry for marking an M-Pesa order fulfilled/unfulfilled.
const { handleAdminFulfill } = require('../../../server/server.js');

module.exports = async function handler(request, response) {
  await handleAdminFulfill(request, response);
};
