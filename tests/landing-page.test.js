const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', 'public');

test('the landing page carries no sign-up form of its own and sends visitors to the working portal', () => {
  const landing = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

  assert.doesNotMatch(landing, /signupModal|auth-form-block/, 'the dead sign-up modal should be gone');
  assert.doesNotMatch(landing, /type="password"/, 'the landing page should not ask for a password it cannot use');
  assert.match(landing, /<a class="rync-home-primary" href="ryncorp-wifi\.html">/);
  assert.match(landing, /<a class="rync-home-secondary" href="network-offers\.html">/);

  for (const page of ['ryncorp-wifi.html', 'wifi-account.html']) {
    assert.ok(fs.existsSync(path.join(root, page)), `${page} should exist, since sign-up lives there`);
  }
});

test('app.js does not look for the removed modal', () => {
  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  assert.doesNotMatch(app, /initAuthModal|signupModal|signupNavBtn/);
});
