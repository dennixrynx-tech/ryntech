const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { server } = require('../server/server.js');

const root = path.resolve(__dirname, '..', 'public');
const sitemapPath = path.join(root, 'sitemap.xml');

function readSitemap() {
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
}

function readPage(file) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/);
  const ogUrl = html.match(/<meta property="og:url" content="([^"]+)"/);
  return {
    canonical: canonical ? canonical[1] : null,
    ogUrl: ogUrl ? ogUrl[1] : null,
    noindex: /<meta name="robots" content="[^"]*noindex/i.test(html)
  };
}

const pages = fs.readdirSync(root).filter(file => file.endsWith('.html') && file !== '404.html' && file !== 'admin.html' && !/^google[0-9a-f]+.html$/i.test(file));

test('robots.txt allows crawling and names the sitemap', () => {
  const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.doesNotMatch(robots, /Disallow:\s*\/\s*$/m, 'nothing should be blocked wholesale');
  assert.match(robots, /Sitemap: https:\/\/ryncorp\.tech\/sitemap\.xml/);
});

test('the sitemap lists every indexable page once, and no page twice', () => {
  const urls = readSitemap();
  assert.equal(new Set(urls).size, urls.length, 'the sitemap should not repeat a page');

  for (const file of pages) {
    const page = readPage(file);
    if (page.noindex) {
      assert.doesNotMatch(urls.join(' '), new RegExp(page.canonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `${file} is noindex and should stay out of the sitemap`);
      continue;
    }
    assert.ok(page.canonical, `${file} needs a canonical address`);
    assert.equal(page.ogUrl, page.canonical, `${file} should share one address in og:url and canonical`);
    assert.ok(urls.includes(page.canonical), `${file} (${page.canonical}) is missing from the sitemap`);
  }

  for (const url of urls) {
    assert.ok(pages.some(file => readPage(file).canonical === url), `${url} is in the sitemap but is no page's canonical address`);
  }
});

test('every address in the sitemap answers with that page', async () => {
  const testServer = http.createServer(server.listeners('request')[0]);
  await new Promise(resolve => testServer.listen(0, '127.0.0.1', resolve));
  const port = testServer.address().port;

  try {
    for (const url of readSitemap()) {
      const route = new URL(url).pathname;
      const response = await fetch(`http://127.0.0.1:${port}${route}`);
      assert.equal(response.status, 200, `${route} should answer`);
      const html = await response.text();
      assert.match(html, new RegExp(`<link rel="canonical" href="${url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`), `${route} should serve the page it claims to be`);
    }
  } finally {
    testServer.close();
  }
});

test('the WiFi and web-development pages are reachable on their clean routes', async () => {
  const testServer = http.createServer(server.listeners('request')[0]);
  await new Promise(resolve => testServer.listen(0, '127.0.0.1', resolve));
  const port = testServer.address().port;

  try {
    for (const route of ['/wifi-offers', '/wifi-installation', '/wifi-help', '/wifi-devices', '/wifi-rewards', '/web-development-request', '/network-payment']) {
      const response = await fetch(`http://127.0.0.1:${port}${route}`);
      assert.equal(response.status, 200, `${route} should answer`);
    }
  } finally {
    testServer.close();
  }
});
