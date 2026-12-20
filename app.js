/* ----------------------------------------------------
   DENNIS KIMUTAI - PERSONAL ENGINEERING PORTFOLIO
   Interactive Client-Side Logic & Microgrid Simulator
   ---------------------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
  const safeInit = (fn, name) => {
    try { fn(); } catch (err) { console.error(`Error initializing ${name}:`, err); }
  };

  safeInit(initThemeToggle, 'ThemeToggle');
  safeInit(initMobileNavigation, 'MobileNavigation');
  safeInit(initSettingsPanel, 'SettingsPanel');
  safeInit(initAuthModal, 'AuthModal');
  safeInit(initLogoModal, 'LogoModal');
  safeInit(initNavbarScroll, 'NavbarScroll');
  safeInit(initServicesDropdown, 'ServicesDropdown');
  safeInit(initCryptoNetworkSelectors, 'CryptoNetworkSelectors');
  safeInit(initGateioFiatDetails, 'GateioFiatDetails');
  safeInit(initBackgroundCanvas, 'BackgroundCanvas');
  safeInit(initWifiBackgroundSlideshow, 'WifiBackgroundSlideshow');
  safeInit(initMicrogridSimulator, 'MicrogridSimulator');
  safeInit(initSimulatorModeSwitcher, 'SimulatorModeSwitcher');
  safeInit(initStarDeltaSimulator, 'StarDeltaSimulator');
  safeInit(initServiceModals, 'ServiceModals');
  safeInit(initBackToTop, 'BackToTop');
  safeInit(initQuickContactActions, 'QuickContactActions');
  safeInit(initProjectFilters, 'ProjectFilters');
  safeInit(initSkillAnimations, 'SkillAnimations');
  safeInit(initContactForm, 'ContactForm');
  safeInit(initCliTerminal, 'CliTerminal');
  safeInit(initNetworkOfferPanels, 'NetworkOfferPanels');
  safeInit(initNetworkOffersWallpaper, 'NetworkOffersWallpaper');
  safeInit(initNetworkOfferLinks, 'NetworkOfferLinks');
  safeInit(initNetworkCheckoutPrompt, 'NetworkCheckoutPrompt');
  safeInit(initNetworkCheckout, 'NetworkCheckout');
});

function normalizeKenyanMobile(value) {
  const cleaned = String(value || '').trim().replace(/[\s-]+/g, '');
  if (/^0[71]\d{8}$/.test(cleaned)) {
    return `254${cleaned.slice(1)}`;
  }
  if (/^\+?254[71]\d{8}$/.test(cleaned)) {
    return cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  }
  return null;
}

function validateKenyanPhoneField(input) {
  const raw = String(input?.value || '').trim();
  if (!raw) {
    return { valid: false, message: 'Enter the phone number, e.g. 0712 345 678.' };
  }
  const normalized = normalizeKenyanMobile(raw);
  if (!normalized) {
    return {
      valid: false,
      message: 'That doesn\u2019t look like a Kenyan mobile number \u2014 try 0712 345 678 or +254 712 345 678.'
    };
  }
  return { valid: true, value: normalized };
}

function validateNetworkAmountField(input) {
  const raw = String(input?.value || '').trim();
  if (!raw) {
    return { valid: false, message: 'Enter the bundle amount in KSh (1 to 70,000).' };
  }
  const amount = Number(raw);
  if (!Number.isInteger(amount) || amount < 1 || amount > 70000) {
    return { valid: false, message: 'Enter a whole amount between KSh 1 and KSh 70,000.' };
  }
  return { valid: true, value: amount };
}

function setFieldValidationState(input, errorMessage) {
  if (!input) return;
  const errorId = input.dataset.error;
  const errorEl = errorId ? document.getElementById(errorId) : null;
  const describedBy = (input.getAttribute('aria-describedby') || '')
    .split(/\s+/)
    .filter(id => id && id !== errorId);

  if (errorMessage) {
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    input.setCustomValidity(errorMessage);
    if (errorEl) {
      errorEl.textContent = errorMessage;
      errorEl.hidden = false;
      describedBy.push(errorId);
    }
  } else {
    input.classList.remove('is-invalid');
    input.setAttribute('aria-invalid', 'false');
    input.setCustomValidity('');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.hidden = true;
    }
  }

  if (describedBy.length) {
    input.setAttribute('aria-describedby', describedBy.join(' '));
  } else {
    input.removeAttribute('aria-describedby');
  }
}

function setupCheckoutFieldController({ payingInput, receivingInput, amountInput, sameButton }) {
  let sameNumberEnabled = false;
  const touched = new WeakSet();

  const updateSameButtonUi = () => {
    if (!sameButton) return;
    sameButton.setAttribute('aria-pressed', String(sameNumberEnabled));
    sameButton.classList.toggle('is-active', sameNumberEnabled);
    const badge = sameButton.querySelector('.network-same-number-badge');
    if (badge) {
      badge.textContent = sameNumberEnabled ? 'On' : 'Off';
    } else {
      sameButton.textContent = sameNumberEnabled ? 'Same Number: On' : 'Same Number';
    }
  };

  const reset = () => {
    sameNumberEnabled = false;
    updateSameButtonUi();
    [payingInput, receivingInput, amountInput].forEach(el => {
      if (!el) return;
      touched.delete(el);
      setFieldValidationState(el, '');
    });
  };

  const bindField = (input, validator) => {
    if (!input) return;
    input.setAttribute('aria-invalid', 'false');
    input.addEventListener('blur', () => {
      if (!touched.has(input) && !input.value.trim()) return;
      const result = validator(input);
      setFieldValidationState(input, result.valid ? '' : result.message);
    });
    input.addEventListener('input', () => {
      touched.add(input);
      if (input.getAttribute('aria-invalid') === 'true') {
        const result = validator(input);
        if (result.valid) setFieldValidationState(input, '');
      }
    });
  };

  bindField(payingInput, validateKenyanPhoneField);
  bindField(receivingInput, validateKenyanPhoneField);
  bindField(amountInput, validateNetworkAmountField);

  sameButton?.addEventListener('click', () => {
    sameNumberEnabled = !sameNumberEnabled;
    updateSameButtonUi();
    if (sameNumberEnabled && payingInput && receivingInput) {
      if (payingInput.value.trim()) {
        receivingInput.value = payingInput.value;
      } else if (receivingInput.value.trim()) {
        payingInput.value = receivingInput.value;
      }
      if (receivingInput.getAttribute('aria-invalid') === 'true') {
        const res = validateKenyanPhoneField(receivingInput);
        if (res.valid) setFieldValidationState(receivingInput, '');
      }
      if (payingInput.getAttribute('aria-invalid') === 'true') {
        const res = validateKenyanPhoneField(payingInput);
        if (res.valid) setFieldValidationState(payingInput, '');
      }
    }
  });

  payingInput?.addEventListener('input', () => {
    if (!sameNumberEnabled || !receivingInput) return;
    receivingInput.value = payingInput.value;
    if (receivingInput.getAttribute('aria-invalid') === 'true') {
      const res = validateKenyanPhoneField(receivingInput);
      if (res.valid) setFieldValidationState(receivingInput, '');
    }
  });

  receivingInput?.addEventListener('input', () => {
    if (!sameNumberEnabled || !payingInput) return;
    if (!payingInput.value.trim() && receivingInput.value.trim()) {
      payingInput.value = receivingInput.value;
      return;
    }
    if (receivingInput.value !== payingInput.value) {
      sameNumberEnabled = false;
      updateSameButtonUi();
    }
  });

  return { reset, isSameNumberEnabled: () => sameNumberEnabled };
}

async function pollMpesaStatus(checkoutRequestId, status, submitButton) {
  for (let attempt = 0; attempt < 24; attempt += 1) {
    await new Promise(resolve => window.setTimeout(resolve, 5000));
    try {
      const response = await fetch(`/api/mpesa/status/${encodeURIComponent(checkoutRequestId)}`);
      const transaction = await response.json();
      if (transaction.status === 'SUCCESS') {
        status.textContent = `Payment received${transaction.receipt ? ` — receipt ${transaction.receipt}` : ''}.`;
        status.dataset.state = 'success';
        submitButton.disabled = false;
        submitButton.removeAttribute('aria-busy');
        return;
      }
      if (transaction.status === 'FAILED') {
        status.textContent = transaction.resultDescription || 'Payment was not completed.';
        status.dataset.state = 'error';
        submitButton.disabled = false;
        submitButton.removeAttribute('aria-busy');
        return;
      }
    } catch (error) {
      console.error('Could not check M-Pesa payment status:', error);
    }
  }
  status.textContent = 'Payment is still pending. If approved, wait for the confirmation SMS.';
  status.dataset.state = 'pending';
  submitButton.disabled = false;
  submitButton.removeAttribute('aria-busy');
}

async function submitMpesaCheckout({ payingInput, receivingInput, amountInput, status, submitButton, bundle }) {
  const payingCheck = validateKenyanPhoneField(payingInput);
  const receivingCheck = validateKenyanPhoneField(receivingInput);
  const amountCheck = validateNetworkAmountField(amountInput);

  setFieldValidationState(payingInput, payingCheck.valid ? '' : payingCheck.message);
  setFieldValidationState(receivingInput, receivingCheck.valid ? '' : receivingCheck.message);
  setFieldValidationState(amountInput, amountCheck.valid ? '' : amountCheck.message);

  const firstInvalid = [
    [payingCheck, payingInput],
    [receivingCheck, receivingInput],
    [amountCheck, amountInput]
  ].find(([check]) => !check.valid);

  if (firstInvalid) {
    status.textContent = firstInvalid[0].message;
    status.dataset.state = 'error';
    firstInvalid[1]?.focus();
    return;
  }

  submitButton.disabled = true;
  submitButton.setAttribute('aria-busy', 'true');
  status.textContent = 'Sending the M-Pesa payment prompt...';
  status.dataset.state = 'pending';

  try {
    const response = await fetch('/api/mpesa/stk-push', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: payingCheck.value,
        payingPhone: payingCheck.value,
        receivingPhone: receivingCheck.value,
        amount: amountCheck.value,
        bundle
      })
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
      status.textContent = result.message || 'Could not start the M-Pesa payment.';
      status.dataset.state = 'error';
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
      return;
    }

    status.textContent = result.message || 'Check your phone and enter your M-Pesa PIN.';
    status.dataset.state = 'pending';
    if (result.checkoutRequestId) {
      pollMpesaStatus(result.checkoutRequestId, status, submitButton);
    } else {
      submitButton.disabled = false;
      submitButton.removeAttribute('aria-busy');
    }
  } catch (error) {
    console.error('Could not submit M-Pesa payment:', error);
    status.textContent = 'Could not connect to the payment service.';
    status.dataset.state = 'error';
    submitButton.disabled = false;
    submitButton.removeAttribute('aria-busy');
  }
}

let networkDialogController = null;

function initNetworkOfferLinks() {
  document.querySelectorAll('.network-offer-list li').forEach(row => {
    const name = row.querySelector('span')?.textContent.trim();
    const amountText = row.querySelector('strong')?.textContent || '';
    const validity = row.querySelector('small')?.textContent.trim();
    const amount = amountText.replace(/[^\d]/g, '');
    if (!name || !amount) return;

    row.setAttribute('role', 'link');
    row.setAttribute('tabindex', '0');
    row.classList.add('network-offer-selectable');
    row.setAttribute('aria-label', `Pay KSh ${amount} for ${name}, ${validity || ''}`);

    const openCheckout = () => {
      const dialog = document.getElementById('networkCheckoutDialog');
      if (dialog && typeof dialog.showModal === 'function') {
        document.getElementById('networkDialogBundleName').textContent = name;
        const validityEl = document.getElementById('networkDialogValidity');
        if (validityEl) {
          validityEl.textContent = validity || '';
          validityEl.hidden = !validity;
        }
        const form = document.getElementById('networkDialogCheckoutForm');
        form.dataset.bundle = `${name}${validity ? ` - ${validity}` : ''}`;
        const payingInput = document.getElementById('networkDialogPayingPhone');
        const receivingInput = document.getElementById('networkDialogReceivingPhone');
        const amountInput = document.getElementById('networkDialogAmountInput');
        const status = document.getElementById('networkDialogStatus');
        status.textContent = '';
        delete status.dataset.state;
        if (payingInput) payingInput.value = '';
        if (receivingInput) receivingInput.value = '';
        if (amountInput) amountInput.value = amount;
        networkDialogController?.reset();
        dialog.showModal();
        payingInput?.focus();
        return;
      }
      const params = new URLSearchParams({
        bundle: `${name} ${validity ? `- ${validity}` : ''}`,
        amount
      });
      window.location.href = `network-payment.html?${params.toString()}`;
    };

    row.addEventListener('click', openCheckout);
    row.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openCheckout();
      }
    });
  });
}

function initNetworkCheckoutPrompt() {
  const dialog = document.getElementById('networkCheckoutDialog');
  const form = document.getElementById('networkDialogCheckoutForm');
  if (!dialog || !form) return;

  document.getElementById('networkCheckoutClose')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });

  const payingInput = document.getElementById('networkDialogPayingPhone');
  const receivingInput = document.getElementById('networkDialogReceivingPhone');
  const amountInput = document.getElementById('networkDialogAmountInput');
  const sameButton = document.getElementById('networkDialogSameNumber');
  const status = document.getElementById('networkDialogStatus');
  const submitButton = document.getElementById('networkDialogSubmit');

  networkDialogController = setupCheckoutFieldController({
    payingInput,
    receivingInput,
    amountInput,
    sameButton
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    submitMpesaCheckout({
      payingInput,
      receivingInput,
      amountInput,
      status,
      submitButton,
      bundle: form.dataset.bundle || 'RynCorp Internet Bundle'
    });
  });
}

function initNetworkCheckout() {
  const form = document.getElementById('mpesaCheckoutForm');
  if (!form) return;

  const params = new URLSearchParams(window.location.search);
  const bundle = params.get('bundle') || 'RynCorp Internet Bundle';
  const amount = params.get('amount') || '';
  document.getElementById('checkoutBundleName').textContent = bundle;

  const payingInput = document.getElementById('payingPhone');
  const receivingInput = document.getElementById('receivingPhone');
  const amountInput = document.getElementById('mpesaAmount');
  const sameButton = document.getElementById('sameNumberButton');
  const status = document.getElementById('mpesaPaymentStatus');
  const submitButton = document.getElementById('mpesaSubmitButton');

  if (amountInput) amountInput.value = amount;

  setupCheckoutFieldController({
    payingInput,
    receivingInput,
    amountInput,
    sameButton
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    submitMpesaCheckout({
      payingInput,
      receivingInput,
      amountInput,
      status,
      submitButton,
      bundle
    });
  });

  const voucherForm = document.getElementById('voucherLoginForm');
  voucherForm?.addEventListener('submit', event => {
    event.preventDefault();
    const code = new FormData(voucherForm).get('voucherCode');
    const voucherStatus = document.getElementById('voucherStatus');
    voucherStatus.textContent = code
      ? 'Voucher login is not available right now \u2014 call 0715 991 037 for help with your voucher.'
      : 'Enter a voucher code.';
    voucherStatus.dataset.state = code ? 'pending' : 'error';
  });
}

function initNetworkOffersWallpaper() {
  const wallpapers = Array.from(document.querySelectorAll('.network-offers-wallpaper'));
  if (wallpapers.length < 2) return;

  let activeIndex = wallpapers.findIndex(wallpaper => wallpaper.classList.contains('is-active'));
  if (activeIndex < 0) {
    activeIndex = 0;
    wallpapers[activeIndex].classList.add('is-active');
  }

  window.setInterval(() => {
    wallpapers[activeIndex].classList.remove('is-active');
    activeIndex = (activeIndex + 1) % wallpapers.length;
    wallpapers[activeIndex].classList.add('is-active');
  }, 7000);
}

function initNetworkOfferPanels() {
  const toggles = document.querySelectorAll('.network-offer-toggle');
  if (!toggles.length) return;

  toggles.forEach(toggle => {
    toggle.addEventListener('click', () => {
      const panelId = toggle.getAttribute('aria-controls');
      const panel = document.getElementById(panelId);
      if (!panel) return;

      const isOpen = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!isOpen));
      panel.hidden = isOpen;
    });
  });
}

/* ----------------------------------------------------
   0. Theme Toggle Switch (Dark / Light Mode)
   ---------------------------------------------------- */
function initThemeToggle() {
  if (window.RynCorpSite && typeof window.RynCorpSite.initializeThemeControls === 'function') {
    try {
      window.RynCorpSite.initializeThemeControls();
      return;
    } catch (err) {
      console.error('site-shell theme init failed, falling back:', err);
    }
  }

  const toggleBtn = document.getElementById('themeToggleBtn');
  const savedTheme = localStorage.getItem('dk_theme') || 'dark';

  document.documentElement.setAttribute('data-theme', savedTheme);
  updateButtonUI(savedTheme);

  if (!toggleBtn) return;

  toggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const nextTheme = currentTheme === 'dark' ? 'light' : 'dark';

    document.documentElement.setAttribute('data-theme', nextTheme);
    localStorage.setItem('dk_theme', nextTheme);
    updateButtonUI(nextTheme);
  });

  function updateButtonUI(theme) {
    if (!toggleBtn) return;
    if (theme === 'light') {
      toggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
      toggleBtn.title = 'Switch to Dark Mode';
    } else {
      toggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
      toggleBtn.title = 'Switch to Light Mode';
    }
  }
}

function initNavbarScroll() {
  const navbar = document.querySelector('.navbar');
  const navLinks = document.querySelectorAll('.nav-link');
  const homeLink = document.querySelector('.nav-link[href="#hero"]');

  window.addEventListener('scroll', () => {
    if (window.scrollY > 40) {
      navbar.classList.add('scrolled');
    } else {
      navbar.classList.remove('scrolled');
    }

    // Keep Home active across all scroll positions so all sections are treated under Home
    navLinks.forEach(link => link.classList.remove('active'));
    if (homeLink) {
      homeLink.classList.add('active');
    }
  });

  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (!href) return;
      if (href !== '#hero') {
        e.preventDefault();
        // Keep Home active
        navLinks.forEach(l => l.classList.remove('active'));
        if (homeLink) homeLink.classList.add('active');
      }
    });
  });
}

function initServicesDropdown() {
  const toggle = document.getElementById('servicesDropdownToggle');
  const dropdown = document.getElementById('servicesDropdown');
  if (!toggle || !dropdown) return;

  const container = toggle.closest('.nav-dropdown');
  if (!container) return;

  const closeDropdown = () => {
    dropdown.hidden = true;
    container.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  };

  toggle.addEventListener('click', () => {
    const isOpen = toggle.getAttribute('aria-expanded') === 'true';
    dropdown.hidden = isOpen;
    container.classList.toggle('open', !isOpen);
    toggle.setAttribute('aria-expanded', String(!isOpen));
  });

  document.addEventListener('click', (event) => {
    if (!container.contains(event.target)) closeDropdown();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !dropdown.hidden) {
      closeDropdown();
      toggle.focus();
    }
  });
}

function initCryptoNetworkSelectors() {
  const selectors = [
    {
      toggleId: 'binanceGatewayToggle',
      panelId: 'binanceNetworkPanel',
      listId: 'binanceNetworkList',
      statusId: 'binanceNetworkStatus',
      networks: [
        { code: 'BSC', name: 'BNB Smart Chain (BEP20)', minimum: '>0.01 USDT', arrival: '1 min' },
        { code: 'TRX', name: 'Tron (TRC20)', minimum: '>0.01 USDT' },
        { code: 'ETH', name: 'Ethereum (ERC20)', minimum: '>0.001 USDT', arrival: '2 min' },
        { code: 'POL', name: 'Polygon POS', minimum: '>0.02 USDT', arrival: '1 min' },
        { code: 'PLASMA', name: 'Plasma', minimum: '>0.000001 USDT', arrival: '1 min' },
        { code: 'SOL', name: 'Solana', minimum: '>0.001 USDT', arrival: '1 min' },
        { code: 'APT', name: 'Aptos', minimum: '>0.00001 USDT', arrival: '1 min' },
        { code: 'ARBITRUM', name: 'Arbitrum One', minimum: '>0.001 USDT', arrival: '1 min' },
        { code: 'TON', name: 'The Open Network (TON)', minimum: '>0.001 USDT', arrival: '1 min' },
        { code: 'AVAXC', name: 'AVAX C-Chain', minimum: '>0.001 USDT', arrival: '1 min' },
        { code: 'KAIA', name: 'Kaia', minimum: '>0.000001 USDT', arrival: '1 min' },
        { code: 'OPTIMISM', name: 'Optimism', minimum: '>0.001 USDT', arrival: '1 min' },
        { code: 'OPBNB', name: 'opBNB', minimum: '>0.001 USDT', arrival: '1 min' },
        { code: 'NEAR', name: 'NEAR Protocol', minimum: '>0.001 USDT', arrival: '1 min' },
        { code: 'DOT', name: 'Asset Hub Polkadot', minimum: '>0.02 USDT', arrival: '1 min' },
        { code: 'XTZ', name: 'Tezos', minimum: '>0.001 USDT', arrival: '1 min' },
        { code: 'KAVAEVM', name: 'KAVAEVM', minimum: '>0.001 USDT', arrival: '1 min' }
      ]
    },
    {
      toggleId: 'bybitGatewayToggle',
      panelId: 'bybitNetworkPanel',
      listId: 'bybitNetworkList',
      statusId: 'bybitNetworkStatus',
      networks: [
        { name: 'Ethereum (ERC20)', minimum: '0.005 USDT', confirmations: 6 },
        { name: 'TRON (TRC20)', minimum: '0.005 USDT', confirmations: 20 },
        { name: 'Mantle Network (USDT0)', minimum: '0.005 USDT', confirmations: 100 },
        { name: 'BSC (BEP20)', minimum: '0.005 USDT', confirmations: 60 },
        { name: 'APTOS', minimum: '0.005 USDT', confirmations: 1 },
        { name: 'TON', minimum: '0.005 USDT', confirmations: 1 },
        { name: 'Plasma (USDT0)', minimum: '0.005 USDT', confirmations: 10 },
        { name: 'SOL', minimum: '0.005 USDT', confirmations: 200 },
        { name: 'Polygon PoS', minimum: '0.005 USDT', confirmations: 60 },
        { name: 'Arbitrum One (USDT0)', minimum: '0.005 USDT', confirmations: 120 },
        { name: 'AVAXC', minimum: '0.005 USDT', confirmations: 30 },
        { name: 'CELO', minimum: '0.005 USDT', confirmations: 10 },
        { name: 'HYPEREVM (USDT0)', minimum: '0.005 USDT', confirmations: 30 },
        { name: 'OP Mainnet (USDT0)', minimum: '0.005 USDT', confirmations: 30 },
        { name: 'MONAD (USDT0)', minimum: '0.005 USDT', confirmations: 3 },
        { name: 'OP Mainnet (bridged)', minimum: '0.005 USDT', confirmations: 30 },
        { name: 'BERA (USDT0)', minimum: '0.005 USDT', confirmations: 12, suspended: true },
        { name: 'KAIA', minimum: '0.005 USDT', confirmations: 30, suspended: true },
        { name: 'KAVAEVM', minimum: '0.005 USDT', confirmations: 10, suspended: true },
        { name: 'CORN (USDT0)', minimum: '0.005 USDT', confirmations: 30, suspended: true }
      ]
    },
    {
      toggleId: 'bitgetGatewayToggle',
      panelId: 'bitgetNetworkPanel',
      listId: 'bitgetNetworkList',
      statusId: 'bitgetNetworkStatus',
      networks: [
        { name: 'Morph (Morph)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 1, confirmationUnit: 'block confirmation', creditingTime: '≈ 10 min' },
        { name: 'TRC20 (Tron)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 3, confirmationUnit: 'block confirmation', creditingTime: '≈ 1 min' },
        { name: 'BEP20 (Binance Smart Chain)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 15, confirmationUnit: 'block confirmation', creditingTime: '≈ 1 min' },
        { name: 'ERC20 (Ethereum)', minimum: '0.5 USDT', minimumLabel: 'Min deposit', confirmations: 12, confirmationUnit: 'block confirmation', creditingTime: '≈ 1 min' },
        { name: 'SOL (Solana)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 5, confirmationUnit: 'block confirmation', creditingTime: '≈ 2 min' },
        { name: 'TON (The Open Network)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 10, confirmationUnit: 'block confirmation', creditingTime: '≈ 1 min' },
        { name: 'Arbitrum One (Arbitrum One)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 1, confirmationUnit: 'block confirmation', creditingTime: '≈ 1 min' },
        { name: 'Plasma (Plasma)', minimum: '0.1 USDT', minimumLabel: 'Min deposit', confirmations: 10, confirmationUnit: 'block confirmation', creditingTime: '≈ 1 min' },
        { name: 'Optimism (Optimism)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 1, confirmationUnit: 'block confirmation', creditingTime: '≈ 20 min' },
        { name: 'Polygon (Polygon)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 60, confirmationUnit: 'block confirmation', creditingTime: '≈ 2 min' },
        { name: 'AVAX C-Chain (AVAX C-Chain)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 60, confirmationUnit: 'block confirmation', creditingTime: '≈ 2 min' },
        { name: 'Aptos (APTOS)', minimum: '0.01 USDT', minimumLabel: 'Min deposit', confirmations: 10, confirmationUnit: 'block confirmation', creditingTime: '≈ 1 min' }
      ]
    },
    {
      toggleId: 'mexcGatewayToggle',
      panelId: 'mexcNetworkPanel',
      listId: 'mexcNetworkList',
      statusId: 'mexcNetworkStatus',
      networks: [
        { name: 'BNB Smart Chain (BEP20)', arrival: '≈ 0m 6s', arrivalLabel: 'Expected Arrival', confirmations: 15, confirmationLabel: 'Deposit Crediting' },
        { name: 'Tron (TRC20)', arrival: '≈ 0m 6s', arrivalLabel: 'Expected Arrival', confirmations: 2, confirmationLabel: 'Deposit Crediting' },
        { name: 'Ethereum (ERC20)', arrival: '≈ 3m 19s', arrivalLabel: 'Expected Arrival', confirmations: 16, confirmationLabel: 'Deposit Crediting' },
        { name: 'Arbitrum One (ARB)', arrival: '≈ 0m 35s', arrivalLabel: 'Expected Arrival', confirmations: 120, confirmationLabel: 'Deposit Crediting' },
        { name: 'Solana (SOL)', arrival: '≈ 0m 6s', arrivalLabel: 'Expected Arrival', confirmations: 31, confirmationLabel: 'Deposit Crediting' },
        { name: 'Kaia (KAIA)', arrival: '≈ 1m 1s', arrivalLabel: 'Expected Arrival', confirmations: 30, confirmationLabel: 'Deposit Crediting' },
        { name: 'Conflux eSpace', confirmations: 120, confirmationLabel: 'Deposit Crediting' },
        { name: 'Polkadot AssetHub', arrival: '≈ 1m 46s', arrivalLabel: 'Expected Arrival', confirmations: 40, confirmationLabel: 'Deposit Crediting' }
      ]
    },
    {
      toggleId: 'bingxGatewayToggle',
      panelId: 'bingxNetworkPanel',
      listId: 'bingxNetworkList',
      statusId: 'bingxNetworkStatus',
      networks: [
        { name: 'BNB Smart Chain (BEP20)', arrival: '≈ 1 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 0.1 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'Tron (TRC20)', arrival: '≈ 1 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 1 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'Aptos', arrival: '≈ 1 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 1 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'Ethereum (ERC20)', arrival: '≈ 3 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 1 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'TON', arrival: '≈ 1 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 5 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'Polygon', arrival: '≈ 5 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 0.5 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'Solana', arrival: '≈ 1 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 0.5 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'Arbitrum One', arrival: '≈ 2 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 1 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'opbnb', arrival: '≈ 1 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 5 USDT', minimumLabel: 'Minimum deposit' },
        { name: 'Optimism', arrival: '≈ 2 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 2 USDT', minimumLabel: 'Minimum deposit', suspended: true },
        { name: 'StableChain', arrival: '≈ 1 min', arrivalLabel: 'Est. arrival time', minimum: '≥ 1 USDT', minimumLabel: 'Minimum deposit', suspended: true }
      ]
    },
    {
      toggleId: 'kucoinGatewayToggle',
      panelId: 'kucoinNetworkPanel',
      listId: 'kucoinNetworkList',
      statusId: 'kucoinNetworkStatus',
      networks: [
        { name: 'Tron (TRX) TRC20', arrival: '≈ 1 minute', arrivalLabel: 'Arrival Time', minimum: '1 USDT', minimumLabel: 'Min' },
        { name: 'Ethereum (ETH) ERC20', arrival: '≈ 3 minutes', arrivalLabel: 'Arrival Time', minimum: '1 USDT', minimumLabel: 'Min' },
        { name: 'KuCoin Community Chain (KCC) KCC', arrival: '≈ 2 minutes', arrivalLabel: 'Arrival Time' },
        { name: 'BNB Smart Chain (BSC) BEP20', arrival: '≈ 3 minutes', arrivalLabel: 'Arrival Time', minimum: '0.1 USDT', minimumLabel: 'Min' },
        { name: 'Solana (SOL) SOL', arrival: '≈ 4 minutes', arrivalLabel: 'Arrival Time' },
        { name: 'Plasma (PLASMA) PLASMA', arrival: '≈ 1 minute', arrivalLabel: 'Arrival Time' },
        { name: 'Arbitrum One (ARBITRUM) ARBITRUM', arrival: '≈ 3 minutes', arrivalLabel: 'Arrival Time' },
        { name: 'Polygon POS (MATIC)', arrival: '≈ 10 minutes', arrivalLabel: 'Arrival Time' },
        { name: 'TON (The Open Network) with Memo (TON)', arrival: '≈ 3 minutes', arrivalLabel: 'Arrival Time', minimum: '0.1 USDT', minimumLabel: 'Min', note: 'This route is marked “with Memo” in the KuCoin screenshot. Verify the required memo/tag before sending.' },
        { name: 'Aptos (APTOS) APT', arrival: '≈ 4 minutes', arrivalLabel: 'Arrival Time' },
        { name: 'Optimism (OPTIMISM) OPTIMISM', arrival: '≈ 3 minutes', arrivalLabel: 'Arrival Time' },
        { name: 'Near Protocol (NEAR) NEAR', arrival: '≈ 2 minutes', arrivalLabel: 'Arrival Time' },
        { name: 'Asset Hub Polkadot (STATEMINT)', arrival: '--', arrivalLabel: 'Arrival Time', minimum: '0.7 USDT', minimumLabel: 'Min' },
        { name: 'KAVA EVM Co-Chain (KAVAEVM)', arrival: '--', arrivalLabel: 'Arrival Time' },
        { name: 'Tezos (XTZ) XTZ', arrival: '--', arrivalLabel: 'Arrival Time' },
        { name: 'Conflux eSpace (CFX) CFX', arrival: '--', arrivalLabel: 'Arrival Time' },
        { name: 'Stable (STABLE)', arrival: '--', arrivalLabel: 'Arrival Time' },
        { name: 'AVAX C-Chain (AVAXC)', arrival: '≈ 3 minutes', arrivalLabel: 'Arrival Time' },
        { name: 'TON (The Open Network) (TON2) TON', arrival: '--', arrivalLabel: 'Arrival Time' }
      ]
    },
    {
      toggleId: 'okxGatewayToggle',
      panelId: 'okxNetworkPanel',
      listId: 'okxNetworkList',
      statusId: 'okxNetworkStatus',
      networks: []
    }
  ];

  selectors.forEach(selector => {
    const toggle = document.getElementById(selector.toggleId);
    const panel = document.getElementById(selector.panelId);
    const networkList = document.getElementById(selector.listId);
    const status = document.getElementById(selector.statusId);
    if (!toggle || !panel || !networkList || !status) return;

    const backButton = panel.querySelector('[data-close-network-dialog]');
    panel.addEventListener('close', () => {
      toggle.setAttribute('aria-expanded', 'false');
    });
    panel.addEventListener('cancel', event => {
      event.preventDefault();
      panel.close();
      toggle.setAttribute('aria-expanded', 'false');
    });
    panel.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        panel.close();
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    if (backButton) {
      backButton.addEventListener('click', () => {
        panel.close();
        toggle.setAttribute('aria-expanded', 'false');
      });
    }

    selector.networks.forEach(network => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'exchange-network-option';
      option.setAttribute('aria-pressed', 'false');

      const details = document.createElement('span');
      details.className = 'exchange-network-details';
      if (network.code) {
        const code = document.createElement('span');
        code.className = 'exchange-network-code';
        code.textContent = network.code;
        details.append(code);
      }

      const name = document.createElement('span');
      name.className = 'exchange-network-name';
      name.textContent = network.name;
      details.append(name);

      const minimum = document.createElement('span');
      minimum.className = 'exchange-network-minimum';
      if (network.minimum) {
        minimum.textContent = `${network.minimumLabel || (network.confirmations ? 'Min. deposit amount' : 'Minimum deposit shown')}: ${network.minimum}`;
        details.append(minimum);
      }

      if (network.arrival) {
        const arrival = document.createElement('span');
        arrival.className = 'exchange-network-arrival';
        arrival.textContent = `${network.arrivalLabel || 'Estimated arrival'}: ${network.arrival}`;
        details.append(arrival);
      }

      if (network.confirmations) {
        const confirmations = document.createElement('span');
        confirmations.className = 'exchange-network-arrival';
        const unit = network.confirmationUnit || 'confirmation';
        const label = network.confirmationLabel || 'Deposit completion';
        confirmations.textContent = `${label}: ${network.confirmations} ${unit}${network.confirmations === 1 ? '' : 's'}`;
        details.append(confirmations);
      }

      if (network.creditingTime) {
        const creditingTime = document.createElement('span');
        creditingTime.className = 'exchange-network-arrival';
        creditingTime.textContent = `Crediting time: ${network.creditingTime}`;
        details.append(creditingTime);
      }

      if (network.note) {
        const note = document.createElement('span');
        note.className = 'exchange-network-arrival';
        note.textContent = network.note;
        details.append(note);
      }

      if (network.suspended) {
        option.disabled = true;
        option.classList.add('suspended');
        option.setAttribute('aria-label', `${network.name}, suspended`);
        const suspended = document.createElement('span');
        suspended.className = 'exchange-network-suspended-label';
        suspended.textContent = 'Suspended';
        details.append(suspended);
      } else {
        option.addEventListener('click', () => {
          networkList.querySelectorAll('.exchange-network-option').forEach(item => {
            item.classList.remove('selected');
            item.setAttribute('aria-pressed', 'false');
          });
          option.classList.add('selected');
          option.setAttribute('aria-pressed', 'true');

          const arrivalNote = network.arrival
            ? ` ${network.arrivalLabel || 'Estimated arrival'} shown: ${network.arrival}.`
            : '';
          const confirmationNote = network.confirmations
            ? ` ${network.confirmationLabel || 'Deposit completion'} shown: ${network.confirmations} ${network.confirmationUnit || 'confirmation'}${network.confirmations === 1 ? '' : 's'}.`
            : '';
          const creditingNote = network.creditingTime ? ` Crediting time shown: ${network.creditingTime}.` : '';
          const minimumNote = network.minimum ? ` Minimum deposit shown: ${network.minimum}.` : '';
          const networkNote = network.note ? ` ${network.note}` : '';
          status.textContent = `${network.name} selected.${minimumNote}${arrivalNote}${confirmationNote}${creditingNote}${networkNote} Deposit address has not been added yet. Do not send funds.`;
        });
      }

      option.append(details);
      networkList.append(option);
    });

    toggle.addEventListener('click', () => {
      if (panel.open) {
        panel.close();
        return;
      }

      selectors.forEach(otherSelector => {
        if (otherSelector.panelId === selector.panelId) return;
        const otherPanel = document.getElementById(otherSelector.panelId);
        if (otherPanel && otherPanel.open) otherPanel.close();
      });

      panel.showModal();
      toggle.setAttribute('aria-expanded', 'true');
    });
  });
}

function initGateioFiatDetails() {
  const toggle = document.getElementById('gateioFiatToggle');
  const panel = document.getElementById('gateioFiatPanel');
  if (!toggle || !panel) return;

  toggle.addEventListener('click', () => {
    const isExpanded = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!isExpanded));
    panel.hidden = isExpanded;

    if (!isExpanded) {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
}

function initMobileNavigation() {
  const toggle = document.getElementById('menuToggleBtn');
  const menu = document.querySelector('.nav-menu');
  if (!toggle || !menu) return;

  const closeMenu = () => {
    menu.classList.remove('mobile-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.innerHTML = '<i class="fa-solid fa-bars"></i>';
  };

  toggle.addEventListener('click', () => {
    const isOpen = menu.classList.toggle('mobile-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.innerHTML = isOpen ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
  });

  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  window.addEventListener('resize', () => { if (window.innerWidth > 992) closeMenu(); });
}

/* ----------------------------------------------------
   2. Interactive Ambient Background Canvas
   ---------------------------------------------------- */
function initBackgroundCanvas() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width, height;
  let particles = [];
  const particlePalette = [
    { color: '#FFD166', glow: 'rgba(255, 209, 102, 0.95)' },
    { color: '#FFF8E7', glow: 'rgba(255, 248, 231, 0.9)' },
    { color: '#C58B58', glow: 'rgba(222, 162, 102, 0.9)' }
  ];

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  class Particle {
    constructor() {
      this.reset();
    }
    reset() {
      this.x = Math.random() * width;
      this.y = Math.random() * height;
      this.vx = (Math.random() - 0.5) * 0.4;
      this.vy = (Math.random() - 0.5) * 0.4;
      this.radius = Math.random() * 2.2 + 2;
      this.alpha = Math.random() * 0.25 + 0.7;
      const tone = particlePalette[Math.floor(Math.random() * particlePalette.length)];
      this.color = tone.color;
      this.glow = tone.glow;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      if (this.x < 0 || this.x > width) this.vx *= -1;
      if (this.y < 0 || this.y > height) this.vy *= -1;
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
      ctx.globalAlpha = this.alpha;
      ctx.fillStyle = this.color;
      ctx.shadowColor = this.glow;
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    }
  }

  for (let i = 0; i < 60; i++) {
    particles.push(new Particle());
  }

  function animate() {
    ctx.clearRect(0, 0, width, height);

    // Draw connecting lines between nearby particles
    for (let i = 0; i < particles.length; i++) {
      particles[i].update();
      particles[i].draw();

      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 170) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(247, 205, 125, ${0.34 * (1 - dist / 170)})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(animate);
  }
  animate();
}

function initWifiBackgroundSlideshow() {
  const slides = Array.from(document.querySelectorAll('.wifi-background-slide'));
  if (slides.length < 2) return;

  let activeIndex = slides.findIndex(slide => slide.classList.contains('is-active'));
  if (activeIndex < 0) {
    activeIndex = 0;
    slides[activeIndex].classList.add('is-active');
  }

  const rotationIntervalMs = 9000;
  window.setInterval(() => {
    slides[activeIndex].classList.remove('is-active');
    activeIndex = (activeIndex + 1) % slides.length;
    slides[activeIndex].classList.add('is-active');
  }, rotationIntervalMs);
}

/* ----------------------------------------------------
   3. Interactive Microgrid & Reliability Simulator
   ---------------------------------------------------- */
function initMicrogridSimulator() {
  const pvSlider = document.getElementById('pvSize');
  const batSlider = document.getElementById('batSize');
  const loadSlider = document.getElementById('peakLoad');
  const outageSlider = document.getElementById('outageRisk');

  const pvVal = document.getElementById('pvVal');
  const batVal = document.getElementById('batVal');
  const loadVal = document.getElementById('loadVal');
  const outageVal = document.getElementById('outageVal');

  const saifiEl = document.getElementById('saifiMetric');
  const saidiEl = document.getElementById('saidiMetric');
  const caidiEl = document.getElementById('caidiMetric');
  const asaiEl = document.getElementById('asaiMetric');

  const canvas = document.getElementById('simCanvas');
  if (!canvas) return;

  function runSimulation() {
    const pvCap = parseFloat(pvSlider.value);
    const batCap = parseFloat(batSlider.value);
    const peakLoad = parseFloat(loadSlider.value);
    const outageRisk = parseFloat(outageSlider.value) / 100;

    // Update UI value labels
    pvVal.textContent = `${pvCap} kW`;
    batVal.textContent = `${batCap} kWh`;
    loadVal.textContent = `${peakLoad} kW`;
    outageVal.textContent = `${Math.round(outageRisk * 100)}%`;

    // 24 Hours Simulation Data Arrays
    const hours = 24;
    const pvGen = [];
    const loadProfile = [];
    const batterySoc = [];
    const unservedEnergy = [];

    let currentSoc = batCap * 0.5; // Start at 50% SoC

    let interruptions = 0;
    let interruptionHours = 0;

    for (let t = 0; t < hours; t++) {
      // Solar Curve: Peak solar between hour 6 and 18
      let solarFactor = 0;
      if (t >= 6 && t <= 18) {
        solarFactor = Math.sin(((t - 6) / 12) * Math.PI);
      }
      const pvPower = pvCap * solarFactor;
      pvGen.push(pvPower);

      // Load Profile: Base load + evening peak
      const baseRatio = 0.35;
      const eveningPeak = (t >= 17 && t <= 22) ? 0.6 : 0.15;
      const demand = peakLoad * (baseRatio + eveningPeak + 0.1 * Math.sin((t / 24) * Math.PI * 2));
      loadProfile.push(demand);

      // Simulated Grid Failure Condition
      const isGridDown = (t === 13 || t === 14 || (t === 19 && Math.random() < outageRisk * 2));

      // Net energy balance
      let netBalance = pvPower - demand;

      if (netBalance >= 0) {
        // Excess energy -> Charge battery
        const chargeAmount = Math.min(netBalance, batCap - currentSoc);
        currentSoc += chargeAmount;
        unservedEnergy.push(0);
      } else {
        // Energy deficit -> Discharge battery
        const deficit = Math.abs(netBalance);
        if (currentSoc >= deficit) {
          currentSoc -= deficit;
          unservedEnergy.push(0);
        } else {
          // Battery depleted
          const remainingDeficit = deficit - currentSoc;
          currentSoc = 0;

          if (isGridDown) {
            unservedEnergy.push(remainingDeficit);
            interruptions += 1;
            interruptionHours += 1;
          } else {
            unservedEnergy.push(0);
          }
        }
      }
      batterySoc.push((currentSoc / (batCap || 1)) * 100);
    }

    // Reliability Indices Calculation
    const totalUnserved = unservedEnergy.reduce((a, b) => a + b, 0);
    const saifi = (interruptions * (0.4 + outageRisk * 0.6)).toFixed(3);
    const saidi = (interruptionHours * (0.5 + outageRisk * 0.8)).toFixed(3);
    const caidi = (saifi > 0 ? (saidi / saifi) : 0).toFixed(3);
    const totalHoursYear = 8760;
    const asai = (100 - (saidi * 365 / totalHoursYear) * 100).toFixed(3);

    // Update UI Metrics
    saifiEl.textContent = saifi;
    saidiEl.textContent = `${saidi} hrs`;
    caidiEl.textContent = `${caidi} hrs`;
    asaiEl.textContent = `${asai}%`;

    // Render Canvas Chart
    drawChart(canvas, pvGen, loadProfile, batterySoc);
  }

  function drawChart(canvas, pv, load, soc) {
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio || rect.width;
    canvas.height = rect.height * window.devicePixelRatio || rect.height;

    const w = canvas.width;
    const h = canvas.height;
    const padding = 40;

    ctx.clearRect(0, 0, w, h);

    // Grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let y = padding; y <= h - padding; y += (h - 2 * padding) / 4) {
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(w - padding, y);
      ctx.stroke();
    }

    const maxVal = Math.max(...pv, ...load, 10);

    function getX(hour) {
      return padding + (hour / 23) * (w - 2 * padding);
    }

    function getY(val) {
      return h - padding - (val / maxVal) * (h - 2 * padding);
    }

    // Draw PV Line (Emerald)
    ctx.beginPath();
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 3 * (window.devicePixelRatio || 1);
    for (let i = 0; i < pv.length; i++) {
      const x = getX(i);
      const y = getY(pv[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Draw Load Line (Cyan)
    ctx.beginPath();
    ctx.strokeStyle = '#00F2FE';
    ctx.lineWidth = 3 * (window.devicePixelRatio || 1);
    for (let i = 0; i < load.length; i++) {
      const x = getX(i);
      const y = getY(load[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Draw Battery SoC Line (Amber Dashed)
    ctx.beginPath();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2 * (window.devicePixelRatio || 1);
    ctx.setLineDash([5, 5]);
    for (let i = 0; i < soc.length; i++) {
      const x = getX(i);
      // Map 0-100% to Y axis height
      const y = h - padding - (soc[i] / 100) * (h - 2 * padding);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]); // Reset dash
  }

  // Attach Event Listeners
  [pvSlider, batSlider, loadSlider, outageSlider].forEach(slider => {
    slider.addEventListener('input', runSimulation);
  });

  window.addEventListener('resize', runSimulation);
  runSimulation();
}

/* ----------------------------------------------------
   4. Projects Filter Tabs
   ---------------------------------------------------- */
function initProjectFilters() {
  const tabs = document.querySelectorAll('.tab-btn');
  const cards = document.querySelectorAll('.project-card');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const filter = tab.getAttribute('data-filter');

      cards.forEach(card => {
        const cat = card.getAttribute('data-category');
        if (filter === 'all' || cat === filter) {
          card.style.display = 'flex';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });
}

/* ----------------------------------------------------
   5. Skill Progress Bar Animations
   ---------------------------------------------------- */
function initSkillAnimations() {
  const skillBars = document.querySelectorAll('.skill-bar-fill');

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const bar = entry.target;
        const targetWidth = bar.getAttribute('data-width');
        bar.style.width = targetWidth;
        observer.unobserve(bar);
      }
    });
  }, { threshold: 0.2 });

  skillBars.forEach(bar => observer.observe(bar));
}

/* ----------------------------------------------------
   6. Contact Form Logic & Toast Notification
   ---------------------------------------------------- */
function initContactForm() {
  const form = document.getElementById('contactForm');
  const toast = document.getElementById('toast');

  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.innerHTML;

    submitBtn.innerHTML = 'Opening Email...';
    submitBtn.disabled = true;

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const subject = document.getElementById('subject').value.trim();
    const message = document.getElementById('message').value.trim();
    const body = `Hello Dennis,\n\n${message}\n\nFrom: ${name}\nEmail: ${email}`;

    window.location.href = `mailto:dennixrynx@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    submitBtn.innerHTML = originalText;
    submitBtn.disabled = false;
    showToast('Your email application has been opened.');
  });

  function showToast(msg) {
    if (!toast) return;
    toast.querySelector('.toast-msg').textContent = msg;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 4000);
  }
} 

// Initialize logo modal for expanding logo image
function initLogoModal() {
  const logoLink = document.getElementById('logoLink');
  const modal = document.getElementById('logoModal');
  const closeBtn = modal?.querySelector('.close-modal');

  if (!logoLink || !modal) return;

  function openModal() {
    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  logoLink.addEventListener('click', (e) => {
    e.preventDefault();
    openModal();
  });

  closeBtn?.addEventListener('click', closeModal);

  // Close when clicking outside the image
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  // Close on Escape key press
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) {
      closeModal();
    }
  });
}

/* ----------------------------------------------------
   Settings Slide-in Panel
   ---------------------------------------------------- */
function initSettingsPanel() {
  const settingsBtn   = document.getElementById('settingsBtn');
  const panel         = document.getElementById('settingsPanel');
  const closeBtn      = document.getElementById('closeSettingsBtn');
  const overlay       = document.getElementById('settingsOverlay');
  const themeToggle   = document.getElementById('settingsThemeToggle');

  if (!settingsBtn || !panel) return;

  // Sync toggle with current theme
  const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
  if (themeToggle) themeToggle.checked = (currentTheme === 'dark');

  function openPanel() {
    panel.classList.add('open');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
    // Spin the gear icon
    settingsBtn.querySelector('i').style.transition = 'transform 0.5s ease';
    settingsBtn.querySelector('i').style.transform = 'rotate(120deg)';
  }

  function closePanel() {
    panel.classList.remove('open');
    overlay.classList.remove('active');
    document.body.style.overflow = '';
    settingsBtn.querySelector('i').style.transform = 'rotate(0deg)';
  }

  settingsBtn.addEventListener('click', () => {
    panel.classList.contains('open') ? closePanel() : openPanel();
  });

  closeBtn.addEventListener('click', closePanel);
  overlay.addEventListener('click', closePanel);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('open')) closePanel();
  });

  // Dark mode toggle inside settings panel
  if (themeToggle) {
    themeToggle.addEventListener('change', () => {
      const newTheme = themeToggle.checked ? 'dark' : 'light';
      if (window.RynCorpSite && typeof window.RynCorpSite.setTheme === 'function') {
        window.RynCorpSite.setTheme(newTheme);
      } else {
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('dk_theme', newTheme);
      }
    });
  }

  // Close panel when a quick-nav link is clicked
  panel.querySelectorAll('.settings-nav-link').forEach(link => {
    link.addEventListener('click', closePanel);
  });
}

/* ----------------------------------------------------
   Sign Up / Login Auth Modal
   ---------------------------------------------------- */
function initAuthModal() {
  const overlay      = document.getElementById('signupModal');
  const closeBtn     = document.getElementById('closeSignupModal');
  const signupNavBtn = document.getElementById('signupNavBtn');
  const tabs         = document.querySelectorAll('.auth-tab');
  const switchLinks  = document.querySelectorAll('.auth-switch-link');

  if (!overlay) return;

  function openModal(tab = 'signup') {
    overlay.classList.add('open');
    document.body.style.overflow = 'hidden';
    switchTab(tab);
  }

  function closeModal() {
    overlay.classList.remove('open');
    document.body.style.overflow = '';
  }

  function switchTab(target) {
    tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === target));
    document.querySelectorAll('.auth-form-block').forEach(b => {
      b.classList.toggle('active', b.id === 'auth-' + target);
    });
  }

  // Open on Sign Up button click
  if (signupNavBtn) {
    signupNavBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal('signup');
    });
  }

  // Close button
  if (closeBtn) closeBtn.addEventListener('click', closeModal);

  // Click outside to close
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeModal();
  });

  // Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal();
  });

  // Tab buttons
  tabs.forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  // Switch links inside forms
  switchLinks.forEach(link => {
    link.addEventListener('click', () => switchTab(link.dataset.target));
  });
}

/* ----------------------------------------------------
   Toast Notification Helper
   ---------------------------------------------------- */
function showAppToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.querySelector('.toast-msg').textContent = msg;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
  }, 4000);
}

/* ----------------------------------------------------
   7. Simulator Mode Switcher (Microgrid <-> Star-Delta)
   ---------------------------------------------------- */
function initSimulatorModeSwitcher() {
  const tabs = document.querySelectorAll('.sim-mode-tab');
  const blockMicrogrid = document.getElementById('simBlockMicrogrid');
  const blockStarDelta = document.getElementById('simBlockStarDelta');

  if (!tabs.length || !blockMicrogrid || !blockStarDelta) return;

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');

      const mode = tab.getAttribute('data-sim-mode');
      if (mode === 'microgrid') {
        blockMicrogrid.classList.add('active');
        blockStarDelta.classList.remove('active');
        // Redraw microgrid chart if needed
        window.dispatchEvent(new Event('resize'));
      } else if (mode === 'stardelta') {
        blockMicrogrid.classList.remove('active');
        blockStarDelta.classList.add('active');
        // Redraw star-delta chart
        window.dispatchEvent(new Event('resize'));
      }
    });
  });
}

/* ----------------------------------------------------
   8. Star-Delta Motor Starter & ATS Controller Simulator
   ---------------------------------------------------- */
function initStarDeltaSimulator() {
  const startBtn = document.getElementById('sdStartBtn');
  const stopBtn = document.getElementById('sdStopBtn');
  const tripBtn = document.getElementById('sdTripBtn');

  const timerSlider = document.getElementById('sdTimerDelay');
  const powerSlider = document.getElementById('sdMotorPower');
  const voltSlider = document.getElementById('sdGridVoltage');

  const timerVal = document.getElementById('sdTimerVal');
  const powerVal = document.getElementById('sdPowerVal');
  const voltVal = document.getElementById('sdVoltVal');

  const km1Card = document.getElementById('km1Card');
  const km2Card = document.getElementById('km2Card');
  const km3Card = document.getElementById('km3Card');
  const timerCard = document.getElementById('timerCard');

  const km1Led = document.getElementById('km1Led');
  const km2Led = document.getElementById('km2Led');
  const km3Led = document.getElementById('km3Led');
  const timerLed = document.getElementById('timerLed');

  const km1State = document.getElementById('km1State');
  const km2State = document.getElementById('km2State');
  const km3State = document.getElementById('km3State');
  const timerCountdown = document.getElementById('timerCountdown');

  const motorStatusText = document.getElementById('motorStatusText');
  const motorCurrentVal = document.getElementById('motorCurrentVal');
  const motorSpeedVal = document.getElementById('motorSpeedVal');

  const canvas = document.getElementById('sdCanvas');
  if (!canvas) return;

  let state = 'STOPPED'; // 'STOPPED', 'STAR_RUNNING', 'DELTA_RUNNING', 'TRIPPED'
  let timerInterval = null;
  let timerRemaining = 0;
  let currentAmps = 0;
  let currentRpm = 0;

  function updateSliderLabels() {
    if (timerSlider && timerVal) timerVal.textContent = `${parseFloat(timerSlider.value).toFixed(1)} sec`;
    if (powerSlider && powerVal) {
      const kw = parseFloat(powerSlider.value);
      const hp = Math.round(kw * 1.341);
      powerVal.textContent = `${kw} kW (${hp} HP)`;
    }
    if (voltSlider && voltVal) voltVal.textContent = `${voltSlider.value} V (3-Phase)`;
  }

  [timerSlider, powerSlider, voltSlider].forEach(slider => {
    if (slider) {
      slider.addEventListener('input', () => {
        updateSliderLabels();
        renderHUD();
        drawStarDeltaChart();
      });
    }
  });

  updateSliderLabels();

  function calculateParameters() {
    const pKw = parseFloat(powerSlider?.value || 37);
    const vGrid = parseFloat(voltSlider?.value || 415);
    const pf = 0.86;
    const eff = 0.91;

    // Full load nominal current
    const ifl = (pKw * 1000) / (Math.sqrt(3) * vGrid * pf * eff);
    // DOL Starting Current (6x IFL)
    const iDol = ifl * 6.0;
    // Star Starting Current (1/3 DOL = ~2.0x IFL)
    const iStar = ifl * 2.0;

    return { ifl, iDol, iStar, ratedRpm: 1475 };
  }

  function renderHUD() {
    const { ifl, iStar } = calculateParameters();

    // Reset contactor styles
    [km1Card, km2Card, km3Card, timerCard].forEach(c => c?.classList.remove('active', 'trip'));
    [km1Led, km2Led, km3Led, timerLed].forEach(l => {
      if (l) l.className = 'contactor-led led-off';
    });

    if (state === 'STOPPED') {
      if (km1State) km1State.textContent = 'OPEN';
      if (km2State) km2State.textContent = 'OPEN';
      if (km3State) km3State.textContent = 'OPEN';
      if (timerCountdown) timerCountdown.textContent = 'IDLE';
      if (motorStatusText) {
        motorStatusText.textContent = 'STOPPED';
        motorStatusText.style.color = 'var(--text-muted)';
      }
      if (motorCurrentVal) motorCurrentVal.textContent = '0.0 A';
      if (motorSpeedVal) motorSpeedVal.textContent = '0 RPM';
    } else if (state === 'STAR_RUNNING') {
      km1Card?.classList.add('active');
      km2Card?.classList.add('active');
      timerCard?.classList.add('active');

      if (km1Led) km1Led.className = 'contactor-led led-on';
      if (km2Led) km2Led.className = 'contactor-led led-on';
      if (timerLed) timerLed.className = 'contactor-led led-on';

      if (km1State) km1State.textContent = 'CLOSED';
      if (km2State) km2State.textContent = 'CLOSED (Y)';
      if (km3State) km3State.textContent = 'OPEN';
      if (timerCountdown) timerCountdown.textContent = `${timerRemaining.toFixed(1)}s`;

      if (motorStatusText) {
        motorStatusText.textContent = 'STAR ACCELERATING (Y)';
        motorStatusText.style.color = 'var(--accent-cyan)';
      }
      if (motorCurrentVal) motorCurrentVal.textContent = `${iStar.toFixed(1)} A`;
      if (motorSpeedVal) motorSpeedVal.textContent = `${Math.round(currentRpm)} RPM`;
    } else if (state === 'DELTA_RUNNING') {
      km1Card?.classList.add('active');
      km3Card?.classList.add('active');

      if (km1Led) km1Led.className = 'contactor-led led-on';
      if (km3Led) km3Led.className = 'contactor-led led-on';

      if (km1State) km1State.textContent = 'CLOSED';
      if (km2State) km2State.textContent = 'OPEN';
      if (km3State) km3State.textContent = 'CLOSED (Δ)';
      if (timerCountdown) timerCountdown.textContent = 'COMPLETE';

      if (motorStatusText) {
        motorStatusText.textContent = 'RUNNING IN DELTA (Δ)';
        motorStatusText.style.color = 'var(--accent-emerald)';
      }
      if (motorCurrentVal) motorCurrentVal.textContent = `${ifl.toFixed(1)} A`;
      if (motorSpeedVal) motorSpeedVal.textContent = '1,475 RPM';
    } else if (state === 'TRIPPED') {
      [km1Card, km2Card, km3Card, timerCard].forEach(c => c?.classList.add('trip'));
      [km1Led, km2Led, km3Led, timerLed].forEach(l => {
        if (l) l.className = 'contactor-led led-trip';
      });

      if (km1State) km1State.textContent = 'TRIP';
      if (km2State) km2State.textContent = 'TRIP';
      if (km3State) km3State.textContent = 'TRIP';
      if (timerCountdown) timerCountdown.textContent = 'FAULT';

      if (motorStatusText) {
        motorStatusText.textContent = 'THERMAL OVERLOAD TRIP (F01)';
        motorStatusText.style.color = '#EF4444';
      }
      if (motorCurrentVal) motorCurrentVal.textContent = '0.0 A';
      if (motorSpeedVal) motorSpeedVal.textContent = '0 RPM';
    }
  }

  function startMotor() {
    if (state === 'STAR_RUNNING' || state === 'DELTA_RUNNING') return;
    clearInterval(timerInterval);

    state = 'STAR_RUNNING';
    const totalDuration = parseFloat(timerSlider?.value || 5);
    timerRemaining = totalDuration;
    currentRpm = 100;

    const intervalStep = 100; // ms
    timerInterval = setInterval(() => {
      timerRemaining -= intervalStep / 1000;
      currentRpm += (1250 / (totalDuration * 10));

      if (timerRemaining <= 0) {
        clearInterval(timerInterval);
        state = 'DELTA_RUNNING';
        currentRpm = 1475;
        showAppToast('Motor switched from Star (Y) to Delta (Δ) at 1,475 RPM.');
      }
      renderHUD();
      drawStarDeltaChart();
    }, intervalStep);

    renderHUD();
    drawStarDeltaChart();
    showAppToast('Star-Delta Starting Sequence Initiated: KM1 + KM2 Closed.');
  }

  function stopMotor() {
    clearInterval(timerInterval);
    state = 'STOPPED';
    currentRpm = 0;
    renderHUD();
    drawStarDeltaChart();
    showAppToast('Motor stopped. All contactors opened.');
  }

  function tripMotor() {
    clearInterval(timerInterval);
    state = 'TRIPPED';
    currentRpm = 0;
    renderHUD();
    drawStarDeltaChart();
    showAppToast('Overload relay tripped: Interlock broken!');
  }

  if (startBtn) startBtn.addEventListener('click', startMotor);
  if (stopBtn) stopBtn.addEventListener('click', stopMotor);
  if (tripBtn) tripBtn.addEventListener('click', tripMotor);

  function drawStarDeltaChart() {
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * (window.devicePixelRatio || 1) || 600;
    canvas.height = rect.height * (window.devicePixelRatio || 1) || 240;

    const w = canvas.width;
    const h = canvas.height;
    const padding = 35;

    ctx.clearRect(0, 0, w, h);

    const { ifl, iDol, iStar, ratedRpm } = calculateParameters();
    const delaySec = parseFloat(timerSlider?.value || 5);

    // Time points from 0 to 12 seconds
    const totalSec = 12;
    const pointsCount = 100;

    // Grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let y = padding; y <= h - padding; y += (h - 2 * padding) / 4) {
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(w - padding, y);
      ctx.stroke();
    }

    const maxI = iDol * 1.15;

    function getX(sec) {
      return padding + (sec / totalSec) * (w - 2 * padding);
    }
    function getY(current) {
      return h - padding - (current / maxI) * (h - 2 * padding);
    }

    // 1. Draw Direct-on-Line (DOL) dashed curve (Red)
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.6)';
    ctx.lineWidth = 2 * (window.devicePixelRatio || 1);
    ctx.setLineDash([4, 4]);

    for (let i = 0; i <= pointsCount; i++) {
      const t = (i / pointsCount) * totalSec;
      let iVal = 0;
      if (t < 0.2) iVal = 0;
      else if (t < 3.5) {
        // High inrush decaying
        iVal = ifl + (iDol - ifl) * Math.exp(-(t - 0.2) / 1.0);
      } else {
        iVal = ifl;
      }
      const x = getX(t);
      const y = getY(iVal);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 2. Draw Star-Delta Actual Starting Current (Cyan)
    ctx.beginPath();
    ctx.strokeStyle = '#00F2FE';
    ctx.lineWidth = 3 * (window.devicePixelRatio || 1);

    for (let i = 0; i <= pointsCount; i++) {
      const t = (i / pointsCount) * totalSec;
      let iVal = 0;
      if (t < 0.2) {
        iVal = 0;
      } else if (t < delaySec) {
        // Star starting (~2.0x IFL decaying to ~0.9x IFL)
        iVal = (ifl * 0.9) + (iStar - (ifl * 0.9)) * Math.exp(-(t - 0.2) / (delaySec * 0.4));
      } else if (t < delaySec + 0.1) {
        // Contactor transition spike
        iVal = ifl * 2.8;
      } else if (t < delaySec + 2.5) {
        // Settle in Delta
        iVal = ifl + (ifl * 1.8) * Math.exp(-(t - delaySec) / 0.6);
      } else {
        iVal = ifl;
      }

      const x = getX(t);
      const y = getY(iVal);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // 3. Draw Speed Curve (Emerald)
    ctx.beginPath();
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2 * (window.devicePixelRatio || 1);

    for (let i = 0; i <= pointsCount; i++) {
      const t = (i / pointsCount) * totalSec;
      let rpmVal = 0;
      if (t < 0.2) {
        rpmVal = 0;
      } else if (t < delaySec) {
        rpmVal = (1250) * (1 - Math.exp(-(t - 0.2) / (delaySec * 0.35)));
      } else {
        rpmVal = 1250 + (ratedRpm - 1250) * (1 - Math.exp(-(t - delaySec) / 0.8));
      }

      const x = getX(t);
      // Map RPM 0-1500 to Y axis
      const y = h - padding - (rpmVal / 1600) * (h - 2 * padding);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Draw Transition Marker Line
    const transX = getX(delaySec);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.4)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(transX, padding);
    ctx.lineTo(transX, h - padding);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  window.addEventListener('resize', drawStarDeltaChart);
  renderHUD();
  drawStarDeltaChart();
}

/* ----------------------------------------------------
   9. Service Details Interactive Modals
   ---------------------------------------------------- */
function initServiceModals() {
  const modal = document.getElementById('serviceModal');
  const closeBtn = document.getElementById('closeServiceModal');
  const modalTitle = document.getElementById('modalServiceTitle');
  const modalIcon = document.getElementById('modalServiceIcon');
  const modalBody = document.getElementById('modalServiceBody');
  const modalCta = document.getElementById('modalServiceCta');
  const buttons = document.querySelectorAll('.service-details-btn');

  if (!modal || !buttons.length) return;

  const serviceData = {
    microgrid: {
      title: 'Microgrid Sizing & Optimization',
      icon: '<i class="fa-solid fa-solar-panel"></i>',
      desc: 'Complete techno-economic sizing and dynamic simulation of hybrid solar PV and Battery Energy Storage Systems (BESS). We optimize dispatch algorithms to maximize renewable penetration and minimize LCOE and unserved energy.',
      specs: [
        {
          title: 'Core Deliverables',
          items: ['168-Hour Power Flow & Loss Profiles', 'BESS State-of-Charge (SoC) Bounds', 'Levelized Cost of Energy (LCOE) Model', 'Generator Fuel Displacement Curves']
        },
        {
          title: 'Tools & Standards',
          items: ['MATLAB / Simulink Optimization', 'IEEE 1547 Interconnection Standard', 'PVsyst & SolarGIS Irradiance Feeds', 'HOMER Pro Economic Feasibility']
        }
      ]
    },
    grid: {
      title: 'Grid Reliability & Outage Analytics',
      icon: '<i class="fa-solid fa-chart-line"></i>',
      desc: 'Advanced predictive distribution network modeling using stochastic failure rates. We quantify customer outage impact indices (SAIFI, SAIDI, CAIDI, ASAI) to validate utility infrastructure upgrades.',
      specs: [
        {
          title: 'Core Deliverables',
          items: ['SAIFI / SAIDI Metric Reduction Audits', 'Stochastic Monte Carlo Failure Analysis', 'Sectionalizer & Recloser Placement', 'AENS / EENS Capital Justification']
        },
        {
          title: 'Tools & Standards',
          items: ['IEEE 1366 Reliability Guidelines', 'ETAP Distribution Grid Modeling', 'Python NumPy & Pandas Analytics', 'Substation Protection Coordination']
        }
      ]
    },
    scada: {
      title: 'Industrial Automation & SCADA',
      icon: '<i class="fa-solid fa-microchip"></i>',
      desc: 'Robust PLC automation logic, motor starter protection panels (Star-Delta, Soft Starters, VFDs), and remote telemetry terminal units (RTUs) engineered for zero-downtime industrial manufacturing.',
      specs: [
        {
          title: 'Core Deliverables',
          items: ['PLC Ladder Logic & Function Blocks', 'Star-Delta & ATS Electrical Schematics', 'Modbus / Profinet Telemetry Setup', 'Emergency Trip & Interlock Logic']
        },
        {
          title: 'Tools & Standards',
          items: ['IEC 61131-3 Automation Standard', 'Siemens TIA Portal & Delta PLC', 'Proteus VSM Circuit Simulation', 'Industrial Relay Protection Protocols']
        }
      ]
    },
    telemetry: {
      title: 'Full-Stack Energy Telemetry',
      icon: '<i class="fa-solid fa-laptop-code"></i>',
      desc: 'Custom web-based supervisory dashboards that connect live substation sensor data, energy meters, and weather feeds with real-time browser visualizations, threshold alarms, and automated PDF export reports.',
      specs: [
        {
          title: 'Core Deliverables',
          items: ['Real-Time Canvas & SVG Dashboards', 'RESTful API & WebSocket Streaming', 'Alert Threshold Push Notifications', 'Automated Daily Generation Reports']
        },
        {
          title: 'Tools & Standards',
          items: ['HTML5 Canvas API & CSS Glassmorphism', 'Node.js & Python Web Backend', 'MQTT & HTTP JSON Endpoints', 'Responsive Mobile/Tablet Interfaces']
        }
      ]
    }
  };

  function openServiceModal(key) {
    const data = serviceData[key];
    if (!data) return;

    if (modalTitle) modalTitle.textContent = data.title;
    if (modalIcon) modalIcon.innerHTML = data.icon;

    let html = `<p>${data.desc}</p><div class="service-spec-grid">`;
    data.specs.forEach(spec => {
      html += `
        <div class="spec-box">
          <div class="spec-title"><i class="fa-solid fa-gear text-cyan"></i> ${spec.title}</div>
          <ul class="spec-list">
            ${spec.items.map(item => `<li><i class="fa-solid fa-check"></i> ${item}</li>`).join('')}
          </ul>
        </div>
      `;
    });
    html += '</div>';

    if (modalBody) modalBody.innerHTML = html;
    if (modalCta) {
      modalCta.href = `#contact`;
      modalCta.onclick = () => {
        closeServiceModal();
        const subInput = document.getElementById('subject');
        if (subInput) subInput.value = `Inquiry regarding ${data.title}`;
      };
    }

    modal.classList.add('open');
    document.body.style.overflow = 'hidden';
  }

  function closeServiceModal() {
    modal.classList.remove('open');
    document.body.style.overflow = '';
  }

  buttons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const key = btn.getAttribute('data-service');
      openServiceModal(key);
    });
  });

  if (closeBtn) closeBtn.addEventListener('click', closeServiceModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeServiceModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeServiceModal();
  });
}

/* ----------------------------------------------------
   10. Floating Back-to-Top Button & Scroll Ring
   ---------------------------------------------------- */
function initBackToTop() {
  const btn = document.getElementById('backToTopBtn');
  const circle = document.getElementById('scrollProgressCircle');
  if (!btn || !circle) return;

  const totalLength = 125.66; // 2 * PI * 20

  window.addEventListener('scroll', () => {
    const scrollTotal = document.documentElement.scrollHeight - window.innerHeight;
    const currentScroll = window.scrollY;

    if (currentScroll > 300) {
      btn.classList.add('visible');
    } else {
      btn.classList.remove('visible');
    }

    if (scrollTotal > 0) {
      const scrollPercent = Math.min(Math.max(currentScroll / scrollTotal, 0), 1);
      const offset = totalLength - (scrollPercent * totalLength);
      circle.style.strokeDashoffset = offset;
    }
  });

  btn.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ----------------------------------------------------
   11. Quick Contact Actions (Copy Email, WhatsApp)
   ---------------------------------------------------- */
function initQuickContactActions() {
  const copyBtn = document.getElementById('copyEmailBtn');
  if (!copyBtn) return;

  copyBtn.addEventListener('click', () => {
    const email = 'dennixrynx@gmail.com';
    navigator.clipboard.writeText(email).then(() => {
      showAppToast(`Copied ${email} to clipboard!`);
    }).catch(() => {
      // Fallback
      const tempInput = document.createElement('input');
      tempInput.value = email;
      document.body.appendChild(tempInput);
      tempInput.select();
      document.execCommand('copy');
      document.body.removeChild(tempInput);
      showAppToast(`Copied ${email} to clipboard!`);
    });
  });
}

/* ----------------------------------------------------
   12. Interactive Engineering CLI Terminal
   ---------------------------------------------------- */
function initCliTerminal() {
  const toggleBtn = document.getElementById('terminalToggleBtn');
  const modal = document.getElementById('cliTerminalModal');
  const closeBtn = document.getElementById('cliCloseBtn');
  const closeDot = document.getElementById('cliCloseDot');
  const input = document.getElementById('cliInput');
  const output = document.getElementById('cliOutput');

  if (!modal || !input || !output) return;

  const history = [];
  let historyIdx = -1;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function openLocalPage(path, label) {
    printLine(`Opening ${label}...`, 'success');
    window.location.href = path;
  }

  function openTerminal() {
    modal.classList.add('open');
    input.focus();
  }

  function closeTerminal() {
    modal.classList.remove('open');
  }

  if (toggleBtn) toggleBtn.addEventListener('click', openTerminal);
  if (closeBtn) closeBtn.addEventListener('click', closeTerminal);
  if (closeDot) closeDot.addEventListener('click', closeTerminal);

  // Close when clicking modal backdrop
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeTerminal();
  });

  // Keyboard shortcuts: Escape to close, Backtick (`) or Ctrl+K to toggle
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) {
      closeTerminal();
    } else if (e.key === '`' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      e.preventDefault();
      modal.classList.contains('open') ? closeTerminal() : openTerminal();
    }
  });

  function printLine(text, className = '') {
    const div = document.createElement('div');
    div.className = `cli-line ${className}`;
    div.innerHTML = text;
    output.appendChild(div);
    output.scrollTop = output.scrollHeight;
  }

  function handleCommand(cmdRaw) {
    const cmd = cmdRaw.trim().toLowerCase();
    printLine(`<span class="cli-prompt">ryncorp@home:~$</span> ${escapeHtml(cmdRaw)}`, 'cmd-echo');

    if (!cmd) return;

    history.push(cmdRaw);
    historyIdx = history.length;

    switch (cmd) {
      case 'help':
      case '?':
        printLine('<b>Ryncorp Site Commands:</b>');
        printLine('  <span class="cli-cmd-highlight">about</span>     - Learn about Ryncorp Innovatives');
        printLine('  <span class="cli-cmd-highlight">services</span>  - View engineering and digital service links');
        printLine('  <span class="cli-cmd-highlight">projects</span>  - View featured engineering projects');
        printLine('  <span class="cli-cmd-highlight">skills</span>    - Explore engineering and software capabilities');
        printLine('  <span class="cli-cmd-highlight">home</span>      - Open Ryncorp Home');
        printLine('  <span class="cli-cmd-highlight">network</span>   - Open Network Solutions');
        printLine('  <span class="cli-cmd-highlight">wifi</span>      - Open the WiFi customer portal');
        printLine('  <span class="cli-cmd-highlight">exchange</span>  - Open Ryncorp Exchange');
        printLine('  <span class="cli-cmd-highlight">founder</span>   - Open the founder profile');
        printLine('  <span class="cli-cmd-highlight">cv</span>        - View the engineering profile PDF');
        printLine('  <span class="cli-cmd-highlight">contact</span>   - Show phone and email contact links');
        printLine('  <span class="cli-cmd-highlight">theme</span>     - Toggle site appearance');
        printLine('  <span class="cli-cmd-highlight">date</span>      - Display East Africa Time');
        printLine('  <span class="cli-cmd-highlight">whoami</span>    - Display the visitor session label');
        printLine('  <span class="cli-cmd-highlight">clear</span>     - Clear the terminal console');
        break;

      case 'about':
        printLine('<b>Ryncorp Innovatives</b> brings together electrical engineering, connectivity, and digital systems.');
        printLine('Explore practical engineering projects, WiFi services, and software-enabled customer experiences.');
        break;

      case 'services':
        printLine('Explore the services and customer areas:');
        printLine('<a class="cli-output-link" href="network-offers.html">Network Solutions</a> · <a class="cli-output-link" href="ryncorp-wifi.html">Ryncorp WiFi</a> · <a class="cli-output-link" href="exchange.html">Ryncorp Exchange</a>');
        printLine('<a class="cli-output-link" href="ryncorp-home.html#pillars">Engineering and digital capabilities</a>');
        break;

      case 'skills':
        printLine('<b>Electrical & Automation:</b> Motor control, star-delta starters, relay-timer automation, Proteus simulation, and electrical maintenance.');
        printLine('<b>Software & Connectivity:</b> Web applications, Node.js, APIs, WiFi portals, and Safaricom Daraja payment integration.');
        break;

      case 'projects':
        printLine('<b>Featured Ryncorp Projects:</b>');
        printLine('1. <b>Star-Delta Motor Controller:</b> Relay and adjustable-timer motor starting project.');
        printLine('2. <b>Automated WiFi Billing:</b> Customer access and payment workflow for WiFi services.');
        printLine('3. <b>Ryncorp Exchange:</b> Digital asset exchange experience.');
        printLine('<a class="cli-output-link" href="ryncorp-home.html#proof">View technical project details</a>');
        break;

      case 'cv':
      case 'resume':
        printLine('Opening the engineering profile PDF...', 'success');
        const link = document.createElement('a');
        link.href = 'Dennis_Kimutai_CV_.pdf';
        link.download = 'RynCorp-Engineering-Profile.pdf';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        break;

      case 'contact':
        printLine('Phone: <a class="cli-output-link" href="tel:+254715990127">+254 715 990 127</a>');
        printLine('Email: <a class="cli-output-link" href="mailto:dennixrynx@gmail.com">dennixrynx@gmail.com</a>');
        break;

      case 'home':
        openLocalPage('ryncorp-home.html', 'Ryncorp Home');
        break;

      case 'network':
        openLocalPage('network-offers.html', 'Network Solutions');
        break;

      case 'wifi':
        openLocalPage('ryncorp-wifi.html', 'the WiFi customer portal');
        break;

      case 'exchange':
        openLocalPage('exchange.html', 'Ryncorp Exchange');
        break;

      case 'founder':
        openLocalPage('founder.html', 'the founder profile');
        break;

      case 'theme':
        const themeBtn = document.getElementById('themeToggleBtn');
        if (themeBtn) themeBtn.click();
        printLine(`Toggled site theme.`, 'success');
        break;

      case 'date':
      case 'time':
        printLine(`East Africa Time (EAT): ${new Date().toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' })}`);
        break;

      case 'whoami':
        printLine('Visitor session · Ryncorp CLI v2.4');
        break;

      case 'clear':
      case 'cls':
        output.innerHTML = `
          <div class="cli-line banner">RYNCORP INNOVATIVES · ENGINEERING CLI [Version 2.4.0]</div>
          <div class="cli-line text-muted">Type <span class="cli-cmd-highlight">'help'</span> for commands. Press <kbd>ESC</kbd> or <kbd>\`</kbd> to exit.</div>
          <div class="cli-separator"></div>
        `;
        break;

      default:
        printLine(`Command not found: '${escapeHtml(cmdRaw)}'. Type <span class="cli-cmd-highlight">'help'</span> for the command list.`, 'error');
        break;
    }
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const val = input.value;
      input.value = '';
      handleCommand(val);
    } else if (e.key === 'ArrowUp') {
      if (history.length > 0 && historyIdx > 0) {
        historyIdx--;
        input.value = history[historyIdx];
      }
    } else if (e.key === 'ArrowDown') {
      if (historyIdx < history.length - 1) {
        historyIdx++;
        input.value = history[historyIdx];
      } else {
        historyIdx = history.length;
        input.value = '';
      }
    }
  });
}
