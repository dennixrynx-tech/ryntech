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
    const showThemeToggle = !document.body.classList.contains('wifi-customer-dashboard') && !document.body.classList.contains('network-offers-page');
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

  document.documentElement.setAttribute('data-theme', getSavedTheme());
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
