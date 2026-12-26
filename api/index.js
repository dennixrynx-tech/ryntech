const { server } = require('../server/server');
const handler = server.listeners('request')[0];

module.exports = (req, res) => handler(req, res);
