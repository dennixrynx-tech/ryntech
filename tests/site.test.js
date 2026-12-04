const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('sitemap lists the main public pages', () => {
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  for (const page of ['index.html', 'founder.html', 'network-offers.html', 'ryncorp-wifi.html', 'exchange.html']) {
    assert.match(sitemap, new RegExp(`/${page}</loc>`));
  }
});

test('main HTML pages contain viewport and stylesheet metadata', () => {
  for (const file of ['index.html', 'network-offers.html', 'network-payment.html', 'ryncorp-wifi.html', 'exchange.html']) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /name="viewport"/);
    assert.match(html, /href="styles\.css(?:\?[^"]*)?"/);
  }
});

test('Explore Services presents separate animated pills with a warm light palette', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const dropdownStyles = css.slice(css.lastIndexOf('/* Explore Services: independent pills'));

  assert.match(html, /id="servicesDropdownToggle"[\s\S]*aria-controls="servicesDropdown"/);
  assert.match(html, /class="services-dropdown-item network-solutions-service"/);
  assert.match(html, /class="rync-home-service-card network-solutions-card"/);
  assert.match(dropdownStyles, /\.services-dropdown\s*\{[\s\S]*?background:\s*transparent;[\s\S]*?box-shadow:\s*none;/);
  assert.match(dropdownStyles, /\.services-dropdown-item\s*\{[\s\S]*?border-radius:\s*999px;/);
  assert.match(dropdownStyles, /transform:\s*translateY\(3px\)\s*scale\(0\.96\)/);
  assert.match(dropdownStyles, /@keyframes services-dropdown-enter/);
  assert.match(dropdownStyles, /\[data-theme="light"\]\s+\.services-dropdown-item\s*\{[\s\S]*#f2e4cd[\s\S]*#e8cb85[\s\S]*#f1eafa/);
  assert.match(css, /\.services-dropdown-item\.network-solutions-service:hover,[\s\S]*?background:\s*linear-gradient\(115deg,\s*#14532d,\s*#064e3b\)/);
  assert.match(css, /\.rync-home-secondary\s*\{[\s\S]*?background:\s*linear-gradient\(110deg,\s*#006b35,\s*#004d2a\)/);
  assert.match(css, /\.home-page \.network-solutions-card:hover,[\s\S]*?background:\s*linear-gradient\(135deg,\s*#14532d,\s*#064e3b\)/);
});

test('Ryncorp Home orders its introduction, ecosystem, and core pillars as requested', () => {
  const html = fs.readFileSync(path.join(root, 'ryncorp-home.html'), 'utf8');
  assert.match(html, /href="ryncorp-home\.css\?v=safaricom-tile-hover-20261204"/);
  const sections = [
    'About Ryncorp Innovatives',
    'Our Mission',
    'Our Vision',
    '<strong>Network Solutions</strong>',
    '<strong>RynCorp WiFi Portal</strong>',
    '<strong>Ryncorp Exchange</strong>',
    'One Hub. Four Integrated Capabilities.'
  ];
  let previousIndex = -1;

  for (const section of sections) {
    const index = html.indexOf(section);
    assert.notEqual(index, -1, `Missing Ryncorp Home content: ${section}`);
    assert.ok(index > previousIndex, `Unexpected Ryncorp Home order at: ${section}`);
    previousIndex = index;
  }

  assert.doesNotMatch(html, /Customer Portal|theme-toggle-label/);
  assert.doesNotMatch(html, /class="btn btn-primary btn-sm">View Bundles/);
  assert.match(html, /class="btn btn-ghost btn-sm page-back-button"/);
  assert.match(html, /href="founder\.html" class="founder-float-button">View Founder Profile<\/a>/);
  assert.match(html, /href="founder\.html">Founder<\/a>/);
  assert.match(html, /<canvas id="homeAmbientCanvas" class="home-ambient-canvas"/);
  assert.match(html, /drawParticleNetwork[\s\S]*drawHoneycomb/);
  assert.match(html, /drawHoneycomb = \(opacity, timestamp, pointer = pointerPosition\)/);
  assert.match(html, /rgba\(56, 38, 23, 0\.2\)/);
  assert.match(html, /rgba\(241, 207, 103, 0\.18\)/);
  assert.match(html, /pointerPosition\.x = event\.clientX/);
  assert.match(html, /highlightRadius = 235/);
  assert.match(html, /rgba\(56, 38, 23, 0\.88\)/);
  assert.match(html, /rgba\(255, 220, 118, 0\.9\)/);
  assert.match(html, /const driftX = \(timestamp \* 0\.012\)/);
  assert.match(html, /const pulse = 0\.82 \+ Math\.sin\(timestamp \* 0\.0014\)/);
  assert.match(html, /phaseDuration = 10000/);
  assert.match(html, /class="network-solutions-route"/);
  assert.match(html, /Contact RynCorp/);
  assert.doesNotMatch(html, /Contact Dennis/);
  assert.match(html, /class="about-vision-card about-intro-card"/);
  assert.match(html, /<h3>RynCorp P2P Exchange<\/h3>/);

  const css = fs.readFileSync(path.join(root, 'ryncorp-home.css'), 'utf8');
  assert.match(css, /\.page-back-button\s*\{[\s\S]*?position:\s*fixed;/);
  assert.match(css, /\.page-back-button\s*\{[\s\S]*?linear-gradient/);
  assert.match(css, /\.founder-float-button\s*\{[\s\S]*?position:\s*fixed;/);
  assert.match(css, /\.founder-float-button\s*\{[\s\S]*?background:\s*linear-gradient/);
  assert.match(css, /\.home-ambient-canvas\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?pointer-events:\s*none;/);
  assert.match(css, /\[data-theme="light"\] \.home-ambient-canvas\s*\{[^}]*opacity:\s*0\.92;/);
  assert.doesNotMatch(css, /\.about-vision-section::before/);
  assert.doesNotMatch(css, /background-size:\s*40px 40px/);
  assert.match(css, /\.about-vision-section\s*\{[^}]*background:\s*transparent;[^}]*border-color:\s*transparent;/);
  assert.match(css, /\.quick-routes a:hover,[\s\S]*?transform:\s*translateY\(3px\) scale\(0\.97\)/);
  assert.match(css, /\.quick-routes \.network-solutions-route:hover,[\s\S]*?background:\s*linear-gradient\(135deg,\s*#14532d,\s*#166534\)/);
  assert.match(css, /\.quick-routes a:hover,[\s\S]*?rgba\(232,\s*121,\s*199,/);
  assert.match(css, /--bg-carbon:\s*#0b0a0a;/i);
  assert.match(css, /--bg-espresso:\s*#16110e;/i);
  assert.match(css, /--bg-espresso-elevated:\s*#1f1814;/i);
  assert.match(css, /--accent-gold:\s*#d4af37;/i);
  assert.match(css, /--accent-gold-muted:\s*#c6a45e;/i);
  assert.match(css, /body\s*\{[\s\S]*?background-color:\s*var\(--bg-carbon\)/);
  assert.match(css, /\.card\s*\{[\s\S]*?background:\s*var\(--bg-espresso\);/);
  assert.match(css, /\.build-card\s*\{[\s\S]*?background:\s*var\(--bg-espresso\);/);
  assert.match(css, /\.ecosystem-card\s*\{[\s\S]*?radial-gradient[\s\S]*?var\(--bg-espresso-elevated\)/);
  assert.match(css, /\.about-vision-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.about-intro-card\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
  assert.match(css, /\.ecosystem-container\s*\{[^}]*max-width:\s*1160px/);
  assert.match(css, /\.ecosystem-card\s*\{[^}]*max-width:\s*1160px/);
  assert.match(css, /\.quick-routes\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /\.ecosystem-card,[\s\S]*?mask-image:\s*radial-gradient\(ellipse at center,\s*#000 82%/);
});

test('founder profile provides the four requested chapters and verification links', () => {
  const html = fs.readFileSync(path.join(root, 'founder.html'), 'utf8');
  for (const section of [
    'ENGINEERING IDENTITY &amp; JOURNEY',
    'ACADEMIC QUALIFICATIONS &amp; FIELD PROGRESS',
    'AMBITIONS &amp; GOALS',
    'ASPIRATIONS &amp; NEXT STEPS',
    'Automatic Star-Delta Starter for an Induction Motor Using Relays and an Adjustable Electronic Timer',
    'View Project Paper (PDF)',
    'View CV (PDF)',
    'Back to Ryncorp Home'
  ]) {
    assert.ok(html.includes(section), `Missing founder profile content: ${section}`);
  }

  assert.doesNotMatch(html, /Download Proteus Simulation|Requires Proteus Design Suite to open/);
  assert.doesNotMatch(html, /Download Project Paper \(PDF\)|download="automatic-star-delta-starter-project-paper\.pdf"/);
  assert.match(html, /<a[^>]*href="assets\/technical-projects\/final-year-project-report\.pdf"[^>]*target="_blank"[^>]*rel="noopener"[^>]*>View Project Paper \(PDF\)<\/a>/);
  assert.doesNotMatch(html, /projectPaperViewer|projectPaperCanvas|projectPaperToggle|pdf\.js/);
  const academicCard = html.match(/<article class="founder-fact-card">([\s\S]*?)<\/article>/);
  assert.ok(academicCard, 'Academic foundation card should be present');
  assert.match(academicCard[1], /SEKU\)\.\s*<\/p>[\s\S]*?<div class="founder-academic-actions">[\s\S]*?href="Dennis_Kimutai_CV_\.pdf"[^>]*>View CV \(PDF\)<\/a>/);
  const contactLinks = html.match(/<div class="founder-contact-links">([\s\S]*?)<\/div>/);
  assert.ok(contactLinks, 'Missing founder contact links');
  assert.match(contactLinks[1], /href="mailto:dennixrynx@gmail\.com"/);
  assert.match(contactLinks[1], /href="https:\/\/wa\.me\/254715990127"/);
  assert.match(contactLinks[1], /href="https:\/\/www\.linkedin\.com\/in\/eng-dennis-kimutai-korir-48b65b253"/);
  assert.match(contactLinks[1], /href="tel:\+254715990127"/);
  assert.equal((contactLinks[1].match(/<a\b/g) || []).length, 4);
  assert.match(contactLinks[1], /contact-brand-logo--gmail/);
  assert.match(contactLinks[1], /fa-whatsapp/);
  assert.match(contactLinks[1], /contact-brand-logo--whatsapp/);
  assert.match(contactLinks[1], /fa-linkedin/);
  assert.match(contactLinks[1], /contact-brand-logo--linkedin/);
  assert.match(contactLinks[1], /src="images\/truecaller-logo\.png"/);
  assert.doesNotMatch(contactLinks[1], /<span\b/);
  assert.doesNotMatch(contactLinks[1], /CV \(PDF\)|Dennis_Kimutai_CV_/);
  const portraitButton = html.match(/<button[^>]*class="founder-portrait-link"[\s\S]*?<\/button>/);
  assert.ok(portraitButton, 'Founder portrait should open its in-page viewer');
  assert.match(portraitButton[0], /aria-haspopup="dialog"/);
  assert.match(portraitButton[0], /aria-controls="founderPortraitModal"/);
  assert.match(portraitButton[0], /<img src="images\/dennis-kimutai-founder\.jpg"/);
  assert.doesNotMatch(portraitButton[0], /href="images\/dennis-kimutai-founder\.jpg"/);
  assert.match(html, /<dialog class="founder-portrait-modal" id="founderPortraitModal"/);
  assert.match(html, /founderPortraitModal\.showModal\(\)/);
  assert.match(html, /founderPortraitModal\.addEventListener\('keydown'/);
  assert.match(html, /event\.target === founderPortraitModal\) founderPortraitModal\.close\(\)/);
  const founderStyles = fs.readFileSync(path.join(root, 'ryncorp-home.css'), 'utf8');
  assert.match(founderStyles, /\.founder-portrait img\s*\{[^}]*height:\s*auto;/);
  assert.doesNotMatch(founderStyles, /\.founder-portrait img\s*\{[^}]*object-fit:\s*cover/);
  assert.match(founderStyles, /\.founder-portrait-modal img\s*\{[\s\S]*?max-height:\s*78vh;[\s\S]*?object-fit:\s*contain;/);
  assert.match(founderStyles, /\.founder-portrait-modal\s*\{[^}]*top:\s*50%;[^}]*left:\s*50%;[^}]*transform:\s*translate\(-50%,\s*-50%\)/);
  assert.match(founderStyles, /\.founder-main::before,[\s\S]*?\.founder-main::after/);
  assert.match(founderStyles, /\.founder-main::before\s*\{[^}]*opacity:\s*0\.2/);
  assert.match(founderStyles, /\[data-theme="light"\] \.founder-main::before\s*\{[^}]*rgba\(75,\s*49,\s*25,\s*0\.12\)/);
  assert.match(founderStyles, /mask-image:\s*radial-gradient\(circle 185px at var\(--founder-pointer-x/);
  assert.match(founderStyles, /\.founder-contact-links \.contact-logo-btn:hover,[\s\S]*?transform:\s*scale\(0\.9\)/);
  assert.match(html, /founderMain\.addEventListener\('pointermove'/);
  assert.match(html, /founderMain\.addEventListener\('pointerleave'/);
  assert.ok(fs.existsSync(path.join(root, 'images', 'dennis-kimutai-founder.jpg')));
  assert.ok(fs.existsSync(path.join(root, 'images', 'truecaller-logo.png')));
  assert.ok(fs.existsSync(path.join(root, 'Dennis_Kimutai_CV_.pdf')));
  assert.ok(fs.existsSync(path.join(root, 'assets', 'technical-projects', 'final-year-project-report.pdf')));
});

test('CLI content and commands match Ryncorp services and the requested palette', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const modalStart = html.indexOf('<div id="cliTerminalModal"');
  const modalEnd = html.indexOf('<script src="app.js"', modalStart);
  assert.ok(modalStart >= 0 && modalEnd > modalStart, 'CLI terminal markup should be present');
  const cliMarkup = html.slice(modalStart, modalEnd);
  assert.match(cliMarkup, /ryncorp@home: ~/);
  assert.doesNotMatch(cliMarkup, /Dennis|Nairobi|Kenya/i);
  assert.match(cliMarkup, /services, projects, wifi, contact/);

  const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const cliStart = app.indexOf('function initCliTerminal()');
  assert.ok(cliStart >= 0, 'CLI handler should be present');
  const cliLogic = app.slice(cliStart);
  assert.doesNotMatch(cliLogic, /Dennis Kimutai|Nairobi, Kenya|dennis@ryncorp|tanzanian-html-web/i);
  for (const command of ["case 'services'", "case 'network'", "case 'wifi'", "case 'exchange'", "case 'founder'"]) {
    assert.ok(cliLogic.includes(command), `Missing CLI command: ${command}`);
  }
  assert.match(cliLogic, /escapeHtml\(cmdRaw\)/);
  assert.match(cliLogic, /RynCorp-Engineering-Profile\.pdf/);

  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const cliStyles = css.slice(css.indexOf('.cli-terminal-modal {'), css.indexOf('/* Ryncorp customer-first homepage */'));
  assert.match(cliStyles, /#25303a/);
  assert.match(cliStyles, /#c6a47e/);
  assert.match(cliStyles, /#a9c5d9/);
  assert.doesNotMatch(cliStyles, /#00F2FE|#10B981/);
});

test('WiFi portal sends an idle authenticated session to the account page after 30 seconds', () => {
  const auth = fs.readFileSync(path.join(root, 'wifi-auth.js'), 'utf8');
  const portal = fs.readFileSync(path.join(root, 'ryncorp-wifi.html'), 'utf8');
  assert.match(auth, /const idleDashboardRedirectMs = 30 \* 1000/);
  assert.match(auth, /\['pointerdown', 'pointermove', 'keydown', 'touchstart', 'scroll'\]/);
  assert.match(auth, /window\.location\.assign\('wifi-account\.html'\)/);
  assert.match(auth, /getElementById\('wifiMyAccountButton'\)/);
  assert.match(portal, /id="wifiMyAccountButton">My Account<\/button>/);
});

test('logo preview has a circuit-pattern metallic frame', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  assert.match(html, /id="logoModal"[^>]*aria-modal="true"/);
  assert.match(html, /class="logo-modal-frame"/);
  assert.match(css, /\.logo-modal-frame::before[\s\S]*?images\/circuit-pattern\.svg/);
  assert.match(css, /\.logo-modal-frame\s*\{[\s\S]*?linear-gradient\(135deg,\s*#c59b50\s+0%,\s*#fff8e9/);
  assert.ok(fs.existsSync(path.join(root, 'images', 'circuit-pattern.svg')));
});
