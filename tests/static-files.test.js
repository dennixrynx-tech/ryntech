const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { server } = require('../server/server.js');

const publicPaths = ['/', '/home', '/ryncorp-wifi', '/styles.css', '/images/RYNCORPLOGO.png', '/wifi-offers.json'];
const privatePaths = [
  '/.env',
  '/.env.example',
  '/.git/HEAD',
  '/server.js',
  '/package.json',
  '/README.md',
  '/tests/site.test.js',
  '/node_modules/left-pad/package.json',
  '/supabase/wifi-auth.sql',
  '/www/index.html'
];

test('the server publishes site files only and keeps the rest of the project folder private', async () => {
  const testServer = http.createServer(server.listeners('request')[0]);
  await new Promise(resolve => testServer.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${testServer.address().port}`;

  try {
    for (const route of publicPaths) {
      const response = await fetch(`${base}${route}`);
      assert.equal(response.status, 200, `${route} should still be public`);
    }

    for (const route of privatePaths) {
      const response = await fetch(`${base}${route}`);
      const body = await response.text();
      assert.equal(response.status, 404, `${route} must not be downloadable`);
      assert.doesNotMatch(body, /MPESA_CONSUMER_SECRET|module\.exports|create table/i, `${route} leaked its contents`);
      assert.match(body, /404 · Page not found/, `${route} should answer with the branded 404 page`);
    }
  } finally {
    testServer.close();
  }
});
