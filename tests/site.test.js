const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('sitemap lists the main public pages', () => {
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  for (const page of ['index.html', 'network-offers.html', 'ryncorp-wifi.html', 'exchange.html']) {
    assert.match(sitemap, new RegExp(`/${page}</loc>`));
  }
});

test('main HTML pages contain viewport and stylesheet metadata', () => {
  for (const file of ['index.html', 'network-offers.html', 'network-payment.html', 'ryncorp-wifi.html', 'exchange.html']) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /name="viewport"/);
    assert.match(html, /href="styles\.css"/);
  }
});
