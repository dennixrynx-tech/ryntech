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
    assert.match(html, /href="styles\.css"/);
  }
});

test('Explore Services presents separate animated pills with a warm light palette', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
  const dropdownStyles = css.slice(css.lastIndexOf('/* Explore Services: independent pills'));

  assert.match(html, /id="servicesDropdownToggle"[\s\S]*aria-controls="servicesDropdown"/);
  assert.match(dropdownStyles, /\.services-dropdown\s*\{[\s\S]*?background:\s*transparent;[\s\S]*?box-shadow:\s*none;/);
  assert.match(dropdownStyles, /\.services-dropdown-item\s*\{[\s\S]*?border-radius:\s*999px;/);
  assert.match(dropdownStyles, /transform:\s*translateY\(3px\)\s*scale\(0\.96\)/);
  assert.match(dropdownStyles, /@keyframes services-dropdown-enter/);
  assert.match(dropdownStyles, /\[data-theme="light"\]\s+\.services-dropdown-item\s*\{[\s\S]*#f2e4cd[\s\S]*#e8cb85[\s\S]*#f1eafa/);
});

test('Ryncorp Home orders its introduction, ecosystem, and core pillars as requested', () => {
  const html = fs.readFileSync(path.join(root, 'ryncorp-home.html'), 'utf8');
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
  assert.match(html, /class="about-vision-card about-intro-card"/);
  assert.match(html, /<h3>RynCorp P2P Exchange<\/h3>/);

  const css = fs.readFileSync(path.join(root, 'ryncorp-home.css'), 'utf8');
  assert.match(css, /\.page-back-button\s*\{[\s\S]*?position:\s*fixed;/);
  assert.match(css, /\.page-back-button\s*\{[\s\S]*?linear-gradient/);
  assert.match(css, /\.founder-float-button\s*\{[\s\S]*?position:\s*fixed;/);
  assert.match(css, /\.founder-float-button\s*\{[\s\S]*?background:\s*linear-gradient/);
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
  assert.match(css, /rgba\(255,\s*255,\s*255,\s*0\.03\)/);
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
  assert.doesNotMatch(html, /href="assets\/technical-projects\/final-year-project-report\.pdf"/);
  assert.match(html, /<button[^>]*id="projectPaperToggle"[^>]*aria-expanded="false"[^>]*aria-controls="projectPaperViewer"[^>]*>View Project Paper \(PDF\)<\/button>/);
  assert.match(html, /<div class="founder-paper-viewer" id="projectPaperViewer" hidden>/);
  assert.match(html, /id="projectPaperCanvas" role="img"/);
  assert.match(html, /id="projectPaperPrevious"[^>]*disabled>Previous page/);
  assert.match(html, /id="projectPaperNext"[^>]*disabled>Next page/);
  assert.match(html, /cdnjs\.cloudflare\.com\/ajax\/libs\/pdf\.js\/3\.11\.174\/pdf\.min\.js/);
  assert.match(html, /getDocument\(projectPaperUrl\)\.promise/);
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
  const portraitLink = html.match(/<a\s+href="images\/dennis-kimutai-founder\.jpg"[\s\S]*?<\/a>/);
  assert.ok(portraitLink, 'Founder portrait should link to its full-size image');
  assert.match(portraitLink[0], /class="founder-portrait-link"/);
  assert.doesNotMatch(portraitLink[0], /target="_blank"|rel="noopener noreferrer"/);
  assert.match(portraitLink[0], /<img src="images\/dennis-kimutai-founder\.jpg"/);
  const founderStyles = fs.readFileSync(path.join(root, 'ryncorp-home.css'), 'utf8');
  assert.match(founderStyles, /\.founder-portrait img\s*\{[^}]*height:\s*auto;/);
  assert.doesNotMatch(founderStyles, /\.founder-portrait img\s*\{[^}]*object-fit:\s*cover/);
  assert.ok(fs.existsSync(path.join(root, 'images', 'dennis-kimutai-founder.jpg')));
  assert.ok(fs.existsSync(path.join(root, 'images', 'truecaller-logo.png')));
  assert.ok(fs.existsSync(path.join(root, 'Dennis_Kimutai_CV_.pdf')));
  assert.ok(fs.existsSync(path.join(root, 'assets', 'technical-projects', 'final-year-project-report.pdf')));
});
