const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', 'public');
const pages = fs.readdirSync(root).filter(file => file.endsWith('.html') && file !== 'admin.html' && !/^google[0-9a-f]+.html$/i.test(file));
const scripts = fs.readdirSync(root).filter(file => file.endsWith('.js'));

test('no page loads an icon or font kit from someone else\'s server', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    assert.doesNotMatch(html, /cdnjs\.cloudflare\.com|font-awesome/i, `${page} should not fetch Font Awesome`);
    assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/, `${page} should not fetch Google Fonts`);
  }
});

test('every icon the pages ask for is drawn by icons.css', () => {
  const icons = fs.readFileSync(path.join(root, 'icons.css'), 'utf8');
  const used = new Set();
  for (const file of pages.concat(scripts)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const name of text.matchAll(/fa-([a-z0-9-]+)/g)) used.add(name[1]);
  }
  used.delete('solid');
  used.delete('brands');
  for (const name of used) {
    assert.match(icons, new RegExp(`\\.fa-${name}\\s*\\{`), `.fa-${name} is used but not drawn`);
  }

  for (const page of pages) {
    assert.match(fs.readFileSync(path.join(root, page), 'utf8'), /href="icons\.css"/, `${page} needs the icon stylesheet`);
  }
});

test('the two typefaces are served from the site itself', () => {
  const shell = fs.readFileSync(path.join(root, 'site-shell.css'), 'utf8');
  for (const font of ['plus-jakarta-sans-latin.woff2', 'jetbrains-mono-latin.woff2']) {
    assert.match(shell, new RegExp(`url\\('/assets/fonts/${font}'\\)`), `${font} should be declared`);
    assert.ok(fs.existsSync(path.join(root, 'assets', 'fonts', font)), `${font} should be in the repository`);
  }
  assert.match(shell, /font-display:\s*swap/, 'text should paint before the font arrives');
});

test('the stylesheet carries no rules for the removed sign-up modal or the old landing page', () => {
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  for (const dead of ['.btn-signup', '.centered-visual', '.impacts-grid', '.skills-matrix', '.timeline-item']) {
    assert.equal(css.includes(dead), false, `${dead} is no longer on any page`);
  }
});
