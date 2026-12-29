const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { server } = require('../server/server.js');
const { calculateMotorEstimate } = require('../public/engineering-tools.js');

const root = path.resolve(__dirname, '..', 'public');

test('sitemap lists the main public pages', () => {
  const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
  for (const route of ['/home', '/founder', '/proteus-projects', '/network-offers', '/ryncorp-wifi', '/exchange', '/terms', '/privacy', '/refund-support']) {
    assert.ok(sitemap.includes(`https://ryncorp.tech${route}</loc>`), `Missing sitemap route: ${route}`);
  }
});

test('all root HTML pages publish absolute social metadata and load the shared site shell', () => {
  const pages = fs.readdirSync(root).filter(file => file.endsWith('.html') && !/^google[0-9a-f]+.html$/i.test(file) && file !== 'admin.html');
  assert.ok(pages.length > 0);

  for (const file of pages) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /property="og:title"/, `${file} is missing Open Graph title`);
    assert.match(html, /property="og:description"/, `${file} is missing Open Graph description`);
    assert.match(html, /property="og:image" content="https:\/\/ryncorp\.tech\/images\/ryncorp-og-banner\.png"/, `${file} is missing the branded Open Graph image`);
    assert.match(html, /property="og:url" content="https:\/\/ryncorp\.tech\//, `${file} is missing an absolute Open Graph URL`);
    assert.match(html, /name="twitter:card" content="summary_large_image"/, `${file} is missing a large Twitter preview`);
    assert.match(html, /rel="icon" type="image\/png" href="\/images\/RYNCORPLOGO\.png"/, `${file} is missing the shared favicon`);
    assert.match(html, /site-shell\.js/, `${file} is missing shared theme and navigation behavior`);
  }
});

test('engineering logs and motor estimator expose the required structure and safety limits', () => {
  const founder = fs.readFileSync(path.join(root, 'founder.html'), 'utf8');
  const projectPage = fs.readFileSync(path.join(root, 'proteus-projects.html'), 'utf8');
  for (const page of [founder, projectPage]) {
    assert.match(page, /Automatic Star-Delta Induction Motor Starter/);
    assert.match(page, /Industrial Motor Maintenance/);
    assert.match(page, /Power Distribution Operations/);
    assert.match(page, /No measured current traces/);
  }
  assert.match(projectPage, /Simulation \/ test results/);
  for (const file of ['index.html', 'ryncorp-home.html', 'proteus-projects.html', 'founder.html']) {
    const page = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(page, /id="motorEstimatorForm"/, `${file} still includes the removed motor estimator form`);
  }

  const standardEstimate = calculateMotorEstimate({
    powerKw: 7.5,
    voltageV: 415,
    phase: 'three',
    lengthM: 30,
    powerFactor: 0.85,
    efficiency: 0.9
  });
  assert.ok(standardEstimate.fullLoadCurrentA > 13 && standardEstimate.fullLoadCurrentA < 14);
  assert.equal(standardEstimate.conductorAreaMm2, 1.5);
  assert.equal(standardEstimate.referenceBreakerA, 20);
  assert.throws(() => calculateMotorEstimate({
    powerKw: 7.5,
    voltageV: 415,
    phase: 'three',
    lengthM: 30,
    powerFactor: 1.2,
    efficiency: 0.9
  }), RangeError);
});

test('main website keeps its service actions without the engineering logs and estimator', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(html, /Automatic Star-Delta Induction Motor Starter/);
  assert.doesNotMatch(html, /id="motorEstimatorForm"/);
  assert.doesNotMatch(html, /Educational screening only—not a cable or breaker selection/);
  assert.match(html, /WiFi\s+Customer Portal/);
  assert.match(html, /Browse Data &amp; Minutes/);
  assert.doesNotMatch(html, /home-engineering\.css/);
  assert.match(html, /engineering-tools\.js/);
  const founder = fs.readFileSync(path.join(root, 'founder.html'), 'utf8');
  assert.match(founder, /href="\/proteus-projects">Open engineering project resources/);
});

test('shared subpage header is minimal and engineering logs provide the requested return button and typography', () => {
  const shell = fs.readFileSync(path.join(root, 'site-shell.js'), 'utf8');
  const shellCss = fs.readFileSync(path.join(root, 'site-shell.css'), 'utf8');
  const projectPage = fs.readFileSync(path.join(root, 'proteus-projects.html'), 'utf8');
  const homePage = fs.readFileSync(path.join(root, 'ryncorp-home.html'), 'utf8');

  assert.match(shell, /class="site-topbar-brand"/);
  assert.match(shell, /class="site-theme-toggle"/);
  assert.match(shellCss, /\.site-topbar-inner\s*\{[^}]*width:\s*100%;/);
  assert.doesNotMatch(shell, /site-topbar-links|href="\/proteus-projects">Engineering/);
  assert.doesNotMatch(shellCss, /site-shell-mounted \.page-back-button,[\s\S]*?display:\s*none/);
  assert.match(homePage, /class="btn btn-primary btn-sm page-back-button"/);
  assert.match(homePage, /class="founder-float-button">View Founder Profile/);
  assert.match(projectPage, /class="projects-back-link" href="\/ryncorp-home">← Back to Ryncorp Home/);
  assert.match(shellCss, /\.projects-page,\s*\.projects-page \.editorial-page\s*\{[^}]*font-family:\s*"Times New Roman", Times, serif;/);
});

test('clean public routes resolve and missing routes return the branded HTTP 404 page', async () => {
  const testServer = http.createServer(server.listeners('request')[0]);
  await new Promise(resolve => testServer.listen(0, '127.0.0.1', resolve));
  const testPort = testServer.address().port;

  try {
    const homeResponse = await fetch(`http://127.0.0.1:${testPort}/home`);
    const projectsResponse = await fetch(`http://127.0.0.1:${testPort}/proteus-projects`);
    const missingResponse = await fetch(`http://127.0.0.1:${testPort}/not-a-real-route`);
    const missingHtml = await missingResponse.text();

    assert.equal(homeResponse.status, 200);
    assert.match(await homeResponse.text(), /Welcome to Ryncorp Innovatives/);
    assert.equal(projectsResponse.status, 200);
    assert.match(await projectsResponse.text(), /Engineering Project Logs/);
    assert.equal(missingResponse.status, 404);
    assert.match(missingHtml, /404 · Page not found/);
    assert.match(missingHtml, /Founder Profile/);
  } finally {
    testServer.close();
  }
});

test('main HTML pages contain viewport and stylesheet metadata', () => {
  for (const file of ['index.html', 'network-offers.html', 'network-payment.html', 'ryncorp-wifi.html', 'exchange.html']) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    assert.match(html, /name="viewport"/);
    assert.match(html, /href="styles\.css(?:\?[^"]*)?"/);
  }
});

test('Network Solutions includes the flyer bundles and matches network-offers.json', () => {
  const html = fs.readFileSync(path.join(root, 'network-offers.html'), 'utf8');
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'network-offers.json'), 'utf8'));
  for (const offer of catalog) {
    assert.ok(html.includes(`data-offer-id="${offer.id}"`), `Missing data-offer-id for ${offer.id}`);
    const formattedPrice = `KSh ${offer.price.toLocaleString('en-US')}`;
    assert.ok(
      html.includes(`<span>${offer.name}</span><strong>${formattedPrice}</strong>`),
      `Missing or mismatched offer row for ${offer.id}: ${offer.name} / ${formattedPrice}`
    );
  }

  assert.match(html, /KSh 19 and KSh 24 1GB, 1-hour bundles are available 11PM–7PM/);
  assert.doesNotMatch(html, /<span>60 minutes<\/span><strong>KSh 51<\/strong>/);
  assert.doesNotMatch(html, /<span>21GB<\/span><strong>KSh 999<\/strong>/);
});

test('robots.txt references sitemap and blocks private paths', () => {
  const robots = fs.readFileSync(path.join(root, 'robots.txt'), 'utf8');
  assert.match(robots, /Disallow:\s*\/api\//);
  assert.match(robots, /Disallow:\s*\/admin/);
  assert.match(robots, /Sitemap:\s*https:\/\/ryncorp\.tech\/sitemap\.xml/);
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
    'id="aboutRyncorpTitle"',
    'data-text="Our Mission"',
    'data-text="Our Vision"',
    '<strong>Network Solutions</strong>',
    '<strong>RynCorp WiFi Portal</strong>',
    '<strong>Ryncorp Exchange</strong>',
    '<strong>RynCorp Web Solutions</strong>'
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
  assert.match(html, /class="btn btn-primary btn-sm page-back-button"/);
  assert.match(html, /href="founder\.html" class="founder-float-button">View Founder Profile<\/a>/);
  assert.match(html, /href="founder\.html">Founder<\/a>/);
  assert.match(html, /<canvas id="homeAmbientCanvas" class="home-ambient-canvas"/);
  assert.match(html, /drawParticleNetwork[\s\S]*drawHoneycomb/);
  assert.match(html, /drawHoneycomb = \(opacity, timestamp, pointer = pointerPosition\)/);
  assert.match(html, /rgba\(56, 38, 23, 0\.2\)/);
  assert.match(html, /rgba\(241, 207, 103, 0\.18\)/);
  assert.match(html, /pointerPosition\.x = event\.clientX/);
  assert.match(html, /highlightRadius = 45/);
  assert.match(html, /rgba\(56, 38, 23, 0\.88\)/);
  assert.match(html, /rgba\(255, 220, 118, 0\.9\)/);
  assert.match(html, /const driftX = \(timestamp \* 0\.012\)/);
  assert.match(html, /const pulse = 0\.82 \+ Math\.sin\(timestamp \* 0\.0014\)/);
  assert.match(html, /phaseDuration = 10000/);
  assert.match(html, /class="network-solutions-route"/);
  assert.match(html, /Contact RynCorp/);
  assert.doesNotMatch(html, /Contact Dennis/);
  assert.match(html, /class="about-vision-card about-intro-card"/);
  assert.match(html, /id="fold-network"[\s\S]*id="fold-wifi"[\s\S]*id="fold-exchange"[\s\S]*id="fold-web"/);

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
  assert.match(css, /--bg-carbon:\s*#1c1c1c;/i);
  assert.match(css, /--bg-espresso:\s*#2a2a2a;/i);
  assert.match(css, /--bg-espresso-elevated:\s*#363636;/i);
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
  assert.match(css, /\.quick-routes\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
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
    'Records and Milestones',
    'View CV (PDF)',
    'Back to Ryncorp Home'
  ]) {
    assert.ok(html.includes(section), `Missing founder profile content: ${section}`);
  }

  const founderHeaderEnd = html.indexOf('</header>');
  const founderBackButton = html.indexOf('<a href="ryncorp-home.html" class="founder-back-button">');
  const founderMainStart = html.indexOf('<main class="founder-main">');
  assert.ok(founderHeaderEnd < founderBackButton && founderBackButton < founderMainStart, 'Back link should sit below the header before the profile content');
  assert.doesNotMatch(html, /class="btn btn-primary btn-sm">← Back to Ryncorp Home/);

  assert.doesNotMatch(html, /Download Proteus Simulation|Requires Proteus Design Suite to open/);
  assert.doesNotMatch(html, /Download Project Paper \(PDF\)|download="automatic-star-delta-starter-project-paper\.pdf"/);
  assert.match(html, /<a class="engineering-projects-link" href="\/proteus-projects">Open engineering project resources &amp; full logs →<\/a>/);
  const projectPage = fs.readFileSync(path.join(root, 'proteus-projects.html'), 'utf8');
  assert.match(projectPage, /<a[^>]*href="assets\/technical-projects\/final-year-project-report\.pdf"[^>]*target="_blank"[^>]*rel="noopener"[^>]*>View Project Paper \(PDF\)<\/a>/);
  assert.doesNotMatch(html, /projectPaperViewer|projectPaperCanvas|projectPaperToggle|pdf\.js/);
  const academicCard = html.match(/<article class="founder-fact-card">([\s\S]*?)<\/article>/);
  assert.ok(academicCard, 'Academic foundation card should be present');
  assert.match(academicCard[1], /SEKU\)\.\s*<\/p>[\s\S]*?<div class="founder-academic-actions">[\s\S]*?href="Dennis_Kimutai_CV_\.pdf"[^>]*>View CV \(PDF\)<\/a>/);
  const contactLinks = html.match(/<div class="founder-contact-links">([\s\S]*?)<\/div>/);
  assert.ok(contactLinks, 'Missing founder contact links');
  assert.match(contactLinks[1], /href="mailto:dennixrynx@gmail\.com"/);
  assert.match(contactLinks[1], /href="https:\/\/wa\.me\/254715992618"/);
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
  assert.match(founderStyles, /\.founder-back-button\s*\{[^}]*position:\s*fixed;[^}]*top:\s*calc\(58px/);
  assert.match(founderStyles, /\.site-shell-mounted \.founder-back-button\s*\{[^}]*top:\s*calc\(86px/);
  assert.match(founderStyles, /@media \(max-width:\s*900px\)\s*\{[\s\S]*?\.founder-back-button\s*\{[^}]*position:\s*relative;/);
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

test('WiFi email verification supports callback success, errors, and resend requests', () => {
  const auth = fs.readFileSync(path.join(root, 'wifi-auth.js'), 'utf8');
  const portal = fs.readFileSync(path.join(root, 'ryncorp-wifi.html'), 'utf8');

  assert.match(auth, /searchParams\.has\('code'\)/);
  assert.match(auth, /if \(\['localhost', '127\.0\.0\.1', '\[::1\]'\]\.includes\(url\.hostname\)\)\s*\{\s*return 'https:\/\/ryncorp\.tech\/ryncorp-wifi\.html'/);
  assert.match(auth, /Your email has been verified\./);
  assert.match(auth, /This verification link is invalid or has expired/);
  assert.match(auth, /client\.auth\.resend\(\{[\s\S]*?type:\s*'signup'[\s\S]*?emailRedirectTo:\s*redirectUrl\(\)/);
  assert.match(portal, /id="wifiResendConfirmationButton">Resend confirmation email/);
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
