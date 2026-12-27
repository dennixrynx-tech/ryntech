// Vercel serverless entry for M-Pesa payment status polling.
const { checkTransactionStatus, sendJson } = require('../../../server/server.js');

module.exports = async function handler(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  let id = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || '');
  if (!id || id === '[id]' || id === 'status') {
    id = decodeURIComponent(url.searchParams.get('id') || '');
  }
  const transaction = await checkTransactionStatus(id);
  sendJson(response, 200, transaction || { status: 'UNKNOWN' });
};
