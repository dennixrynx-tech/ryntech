(function () {
  'use strict';

  const themeStorageKey = 'dk_theme';
  const legacyThemeStorageKey = 'ryncorp-home-theme';
  const boundThemeButtons = new WeakSet();

  function getSavedTheme() {
    const savedTheme = localStorage.getItem(themeStorageKey);
    if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;

    const legacyTheme = localStorage.getItem(legacyThemeStorageKey);
    if (legacyTheme === 'light' || legacyTheme === 'dark') {
      localStorage.setItem(themeStorageKey, legacyTheme);
      return legacyTheme;
    }

    return 'dark';
  }

  function updateThemeButtons(theme) {
    document.querySelectorAll('#themeToggleBtn, #themeToggle, [data-site-theme-toggle]').forEach(button => {
      const isLight = theme === 'light';
      button.setAttribute('aria-pressed', String(isLight));
      button.setAttribute('aria-label', isLight ? 'Switch to dark mode' : 'Switch to light mode');
      button.title = isLight ? 'Switch to dark mode' : 'Switch to light mode';

      const themeIcon = button.querySelector('[data-theme-icon], .theme-toggle-icon');
      if (themeIcon) {
        themeIcon.textContent = isLight ? '☾' : '☼';
      } else {
        const sunIcon = button.querySelector('.fa-sun');
        const moonIcon = button.querySelector('.fa-moon');
        if (sunIcon) sunIcon.hidden = !isLight;
        if (moonIcon) moonIcon.hidden = isLight;
      }
    });
  }

  function setTheme(theme) {
    if (theme !== 'light' && theme !== 'dark') {
      throw new TypeError('Theme must be "light" or "dark".');
    }

    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(themeStorageKey, theme);
    localStorage.removeItem(legacyThemeStorageKey);
    updateThemeButtons(theme);
  }

  function initializeThemeControls() {
    document.querySelectorAll('#themeToggleBtn, #themeToggle, [data-site-theme-toggle]').forEach(button => {
      if (boundThemeButtons.has(button)) return;
      boundThemeButtons.add(button);
      button.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        setTheme(currentTheme === 'light' ? 'dark' : 'light');
      });
    });
    updateThemeButtons(document.documentElement.getAttribute('data-theme') || 'dark');
  }

  function mountSharedHeader() {
    if (document.body.classList.contains('home-page')) return;

    document.body.classList.add('site-shell-mounted');
    const header = document.createElement('header');
    header.className = 'navbar site-topbar';
    const showThemeToggle = !document.body.classList.contains('wifi-customer-dashboard');
    header.innerHTML = `
      <div class="site-topbar-inner">
        <a class="site-topbar-brand" href="/home">
          <img src="/images/RYNCORPLOGO.png" alt="" width="52" height="52">
          <span>RYNCORP <strong>INNOVATIVES</strong></span>
        </a>
        ${showThemeToggle ? `<button class="site-theme-toggle" id="themeToggleBtn" data-site-theme-toggle type="button" aria-label="Switch to light mode">
          <span data-theme-icon aria-hidden="true">☼</span>
        </button>` : ''}
      </div>
    `;

    const existingHeader = document.querySelector('header.navbar');
    if (existingHeader) existingHeader.replaceWith(header);
    else document.body.prepend(header);
  }

  function mountPolicyFooter() {
    if (document.querySelector('.site-policy-footer')) return;

    const footer = document.createElement('footer');
    footer.className = 'site-policy-footer';
    footer.innerHTML = `
      <span>© Ryncorp Innovatives</span>
      <nav aria-label="Policies">
        <a href="/terms">Terms of Service</a>
        <a href="/privacy">Privacy Policy</a>
        <a href="/refund-support">Refund &amp; Support</a>
      </nav>
    `;
    document.body.append(footer);
  }

  function registerPwa() {
    if (!('serviceWorker' in navigator)) return;
    if (!document.querySelector('link[rel="manifest"]')) {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = '/manifest.json';
      document.head.appendChild(link);
    }
    if (!document.querySelector('meta[name="theme-color"]')) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      meta.content = '#0b1220';
      document.head.appendChild(meta);
    }
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }


  function mountPageLoader() {
    if (document.getElementById('site-loader')) return;

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const loader = document.createElement('div');
    loader.id = 'site-loader';
    loader.className = 'site-loader';
    loader.setAttribute('role', 'status');
    loader.setAttribute('aria-live', 'polite');
    loader.innerHTML = `
      <div class="site-loader-panel">
        <div class="site-loader-mark" aria-hidden="true">
          <svg class="site-loader-ring" viewBox="0 0 64 64" focusable="false">
            <defs>
              <linearGradient id="siteLoaderGradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#7dd3fc"></stop>
                <stop offset="1" stop-color="#0ea5e9"></stop>
              </linearGradient>
            </defs>
            <circle class="site-loader-ticks" cx="32" cy="32" r="30"></circle>
            <circle class="site-loader-track" cx="32" cy="32" r="25"></circle>
            <circle class="site-loader-arc" cx="32" cy="32" r="25" stroke="url(#siteLoaderGradient)"></circle>
          </svg>
          <img class="site-loader-icon" src="/images/icon-192.png" alt="" width="192" height="192">
        </div>
        <div class="site-loader-readout" aria-hidden="true">
          <span class="site-loader-label">Loading</span>
          <span class="site-loader-percent">0%</span>
        </div>
        <div class="site-loader-bar" aria-hidden="true"><span class="site-loader-bar-fill"></span></div>
        <span class="site-loader-sr">Loading the page</span>
      </div>
    `;

    const percentEl = loader.querySelector('.site-loader-percent');
    const fillEl = loader.querySelector('.site-loader-bar-fill');
    const startedAt = performance.now();
    let finished = false;
    let rafId = 0;

    function paint(percent) {
      percentEl.textContent = percent + '%';
      fillEl.style.transform = 'scaleX(' + (percent / 100) + ')';
    }

    function tick() {
      if (finished) return;
      const elapsed = performance.now() - startedAt;
      const value = Math.round(90 * (1 - Math.exp(-elapsed / 1100)));
      paint(value);
      rafId = window.requestAnimationFrame(tick);
    }

    function finish() {
      if (finished) return;
      finished = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      paint(100);
      const wait = Math.max(0, 550 - (performance.now() - startedAt));
      window.setTimeout(() => {
        loader.classList.add('site-loader--done');
        const remove = () => loader.remove();
        loader.addEventListener('transitionend', remove, { once: true });
        window.setTimeout(remove, 900);
      }, wait);
    }

    function adopt() {
      if (document.body && loader.parentNode !== document.body) document.body.appendChild(loader);
    }

    document.documentElement.appendChild(loader);

    if (!reducedMotion) rafId = window.requestAnimationFrame(tick);

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', adopt, { once: true });
    } else {
      adopt();
    }

    if (document.readyState === 'complete') finish();
    else window.addEventListener('load', finish, { once: true });
    window.setTimeout(finish, 9000);
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) loader.remove();
    });
  }

  document.documentElement.setAttribute('data-theme', getSavedTheme());
  mountPageLoader();
  window.RynCorpSite = { initializeThemeControls, setTheme };
  registerPwa();

  function mountSharedShell() {
    mountSharedHeader();
    mountPolicyFooter();
    initializeThemeControls();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountSharedShell, { once: true });
  } else {
    mountSharedShell();
  }
})();
