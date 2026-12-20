const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'build-www.js');

function buildInto(target) {
  execFileSync(process.execPath, [script, '--out', target], { cwd: root, stdio: 'pipe' });
  return target;
}

test('www is generated from the site files, not edited by hand or kept in git', () => {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
  assert.equal(config.webDir, 'www', 'Capacitor should package www');

  const ignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
  assert.match(ignore, /^\/www\/$/m, 'the generated folder should be ignored');

  try {
    const tracked = execFileSync('git', ['ls-files', 'www'], { cwd: root, encoding: 'utf8' }).trim();
    assert.equal(tracked, '', 'the generated folder should not be tracked');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
});

test('the build copies the site and nothing private', () => {
  const target = buildInto(fs.mkdtempSync(path.join(os.tmpdir(), 'ryncorp-www-')));

  for (const file of ['index.html', 'styles.css', 'app.js', 'site-shell.js', 'manifest.json', 'wifi-offers.json', 'images/RYNCORPLOGO.png']) {
    assert.ok(fs.existsSync(path.join(target, file)), `${file} should be in the app copy`);
  }
  for (const file of ['server.js', '.env', 'package.json', 'capacitor.config.json', 'WEBSITE.HTML', 'tests/site.test.js', 'assets/downloads/ryncorp-innovatives.apk']) {
    assert.equal(fs.existsSync(path.join(target, file)), false, `${file} should not ship in the app`);
  }
});

test('the check mode notices when the copy drifts from the site', () => {
  const target = buildInto(fs.mkdtempSync(path.join(os.tmpdir(), 'ryncorp-www-')));
  const check = () => execFileSync(process.execPath, [script, '--out', target, '--check'], { cwd: root, stdio: 'pipe' });

  assert.doesNotThrow(check, 'a fresh copy should match');

  fs.writeFileSync(path.join(target, 'draft.html'), '<p>left over</p>');
  assert.throws(check, 'a file the site does not have should be reported');

  fs.rmSync(path.join(target, 'draft.html'));
  const styles = path.join(target, 'styles.css');
  fs.appendFileSync(styles, '\n/* edited by hand */\n');
  assert.throws(check, 'a hand edit should be reported');
});

test('package.json offers the build and the sync', () => {
  const scripts = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts;
  assert.match(scripts['build:www'], /build-www\.js/);
  assert.match(scripts['android:sync'], /build-www\.js/);
  assert.match(scripts['android:sync'], /cap sync android/);
});
