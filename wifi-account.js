document.addEventListener('DOMContentLoaded', async () => {
  const status = document.getElementById('wifiDashboardStatus');
  const logoutButton = document.getElementById('wifiDashboardLogout');
  const passwordResetButton = document.getElementById('wifiDashboardPasswordReset');
  const packageList = document.getElementById('wifiBundleOffers');
  const checkoutDialog = document.getElementById('wifiPurchaseDialog');
  const checkoutForm = document.getElementById('wifiBundleCheckoutForm');
  const checkoutPhone = document.getElementById('wifiMpesaPhone');
  const checkoutStatus = document.getElementById('wifiPurchaseStatus');
  const checkoutButton = document.getElementById('wifiBundlePayButton');
  const activationContact = document.getElementById('wifiActivationContact');
  const menuToggle = document.getElementById('wifiDashboardMenuToggle');
  const menu = document.getElementById('wifiDashboardMenu');
  const plansPanel = document.getElementById('wifiPlans');
  const buyBundleButton = document.getElementById('wifiBuyBundleButton');
  const profilePanel = document.getElementById('wifiProfile');
  const profileButtons = [
    document.getElementById('wifiProfileButton'),
    document.getElementById('wifiMenuProfileButton')
  ];
  const devicesPanel = document.getElementById('wifiDevices');
  const devicesButton = document.getElementById('wifiDevicesButton');
  const config = window.RYNCORP_SUPABASE_CONFIG;
  const sdk = window.supabase;
  const projectUrl = config && typeof config.url === 'string' ? config.url.trim() : '';
  const publicKey = config && typeof config.anonKey === 'string' ? config.anonKey.trim() : '';
  const schemaReady = window.RYNCORP_SUPABASE_SCHEMA_READY === true;

  function showStatus(text, state) {
    status.textContent = text;
    status.hidden = !text;
    if (state) {
      status.dataset.state = state;
    } else {
      delete status.dataset.state;
    }
  }

  function setMenuOpen(isOpen) {
    menu.hidden = !isOpen;
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Close account menu' : 'Open account menu');
  }

  function setPanelOpen(panel, controls, isOpen, shouldScroll) {
    panel.hidden = !isOpen;
    controls.forEach(control => control.setAttribute('aria-expanded', String(isOpen)));
    if (isOpen && shouldScroll) {
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      panel.scrollIntoView({ behavior, block: 'start' });
    }
  }

  function togglePanel(panel, controls, shouldScroll) {
    setPanelOpen(panel, controls, panel.hidden, shouldScroll);
  }

  function signInUrl() {
    return new URL('ryncorp-wifi.html?signin=1', window.location.href).href;
  }

  function formatDate(value) {
    if (!value) return 'Not recorded yet';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString();
  }

  function displayLoginHistory(logins) {
    const historyList = document.getElementById('wifiLoginHistory');
    historyList.replaceChildren();
    if (!logins.length) {
      const item = document.createElement('li');
      item.textContent = 'No login records yet.';
      historyList.appendChild(item);
      return;
    }
    logins.forEach(login => {
      const item = document.createElement('li');
      item.textContent = formatDate(login.signed_in_at);
      historyList.appendChild(item);
    });
  }

  let selectedOffer = null;
  let accountEmail = '';

  function setCheckoutStatus(text, state) {
    checkoutStatus.textContent = text;
    checkoutStatus.dataset.state = state || '';
  }

  function buildActivationLink(offer, phone, receipt) {
    const message = [
      'Hello RynCorp, please activate my WiFi bundle after payment.',
      `Account email: ${accountEmail}`,
      `Bundle: ${offer.name} (${offer.duration}) — KSh ${offer.price}`,
      `M-Pesa number: ${phone}`,
      `M-Pesa receipt: ${receipt || 'I will provide the receipt from my M-Pesa SMS'}`
    ].join('\n');
    activationContact.href = `https://wa.me/254715990127?text=${encodeURIComponent(message)}`;
    activationContact.hidden = false;
  }

  function renderWifiOffers(offers) {
    const cards = offers.map(offer => {
      const card = document.createElement('article');
      card.className = 'wifi-plan-card';

      const name = document.createElement('h3');
      name.textContent = offer.name;

      const duration = document.createElement('p');
      duration.className = 'wifi-plan-duration';
      duration.textContent = `Unlimited access · ${offer.duration}`;

      const price = document.createElement('strong');
      price.className = 'wifi-plan-price';
      price.textContent = `KSh ${offer.price}`;

      const buyButton = document.createElement('button');
      buyButton.type = 'button';
      buyButton.className = 'wifi-bundle-buy-button';
      buyButton.textContent = 'Choose bundle';
      buyButton.addEventListener('click', () => {
        selectedOffer = offer;
        document.getElementById('wifiSelectedBundle').textContent = `${offer.name} · ${offer.duration}`;
        document.getElementById('wifiSelectedPrice').textContent = `Amount to pay: KSh ${offer.price}`;
        activationContact.hidden = true;
        setCheckoutStatus('', '');
        if (!checkoutDialog.open) checkoutDialog.showModal();
        checkoutPhone.focus({ preventScroll: true });
      });

      card.append(name, duration, price, buyButton);
      return card;
    });
    packageList.replaceChildren(...cards);
  }

  async function pollWifiPayment(checkoutRequestId, offer, phone) {
    for (let attempt = 0; attempt < 24; attempt += 1) {
      await new Promise(resolve => window.setTimeout(resolve, 5000));
      try {
        const response = await fetch(`/api/mpesa/status/${encodeURIComponent(checkoutRequestId)}`);
        const payment = await response.json();
        if (payment.status === 'SUCCESS') {
          const receiptText = payment.receipt ? ` M-Pesa receipt: ${payment.receipt}.` : '';
          setCheckoutStatus(`Payment confirmed for ${offer.name}.${receiptText} WiFi activation is manual.`, 'success');
          buildActivationLink(offer, phone, payment.receipt);
          checkoutButton.disabled = false;
          checkoutButton.removeAttribute('aria-busy');
          return;
        }
        if (payment.status === 'FAILED') {
          setCheckoutStatus(payment.resultDescription || 'Payment was not completed.', 'error');
          checkoutButton.disabled = false;
          checkoutButton.removeAttribute('aria-busy');
          return;
        }
      } catch (error) {
        console.error('Could not check the WiFi payment status:', error);
      }
    }
    setCheckoutStatus('Payment is still pending. Check your phone before trying again.', 'pending');
    checkoutButton.disabled = false;
    checkoutButton.removeAttribute('aria-busy');
  }

  checkoutForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!selectedOffer) {
      setCheckoutStatus('Choose a WiFi bundle first.', 'error');
      return;
    }

    const phone = checkoutPhone.value.trim();
    checkoutButton.disabled = true;
    checkoutButton.setAttribute('aria-busy', 'true');
    activationContact.hidden = true;
    setCheckoutStatus('Sending the M-Pesa payment prompt...', 'pending');

    try {
      const response = await fetch('/api/mpesa/stk-push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productType: 'wifi', offerId: selectedOffer.id, phone })
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        setCheckoutStatus(result.message || 'Could not start the M-Pesa payment.', 'error');
        checkoutButton.disabled = false;
        checkoutButton.removeAttribute('aria-busy');
        return;
      }

      setCheckoutStatus(result.message || 'Check your phone and enter your M-Pesa PIN.', 'pending');
      if (result.checkoutRequestId) {
        pollWifiPayment(result.checkoutRequestId, selectedOffer, phone);
      } else {
        setCheckoutStatus('Prompt sent. Check your phone for the payment request.', 'pending');
        checkoutButton.disabled = false;
        checkoutButton.removeAttribute('aria-busy');
      }
    } catch (error) {
      console.error('Could not submit the WiFi payment:', error);
      setCheckoutStatus('Could not connect to the payment service.', 'error');
      checkoutButton.disabled = false;
      checkoutButton.removeAttribute('aria-busy');
    }
  });

  document.getElementById('wifiPurchaseClose').addEventListener('click', () => checkoutDialog.close());
  checkoutDialog.addEventListener('click', event => {
    if (event.target === checkoutDialog) checkoutDialog.close();
  });

  menuToggle.addEventListener('click', () => setMenuOpen(menu.hidden));
  document.getElementById('wifiMenuPlansButton').addEventListener('click', () => {
    setPanelOpen(plansPanel, [buyBundleButton], true, true);
    setMenuOpen(false);
  });
  profileButtons[0].addEventListener('click', () => togglePanel(profilePanel, profileButtons, true));
  profileButtons[1].addEventListener('click', () => {
    setPanelOpen(profilePanel, profileButtons, true, true);
    setMenuOpen(false);
  });
  devicesButton.addEventListener('click', () => togglePanel(devicesPanel, [devicesButton], true));
  buyBundleButton.addEventListener('click', () => togglePanel(plansPanel, [buyBundleButton], true));

  document.addEventListener('click', event => {
    if (!menu.contains(event.target) && !menuToggle.contains(event.target)) {
      setMenuOpen(false);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      setMenuOpen(false);
      menuToggle.focus();
    }
  });

  if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') {
    showStatus('Open this page through localhost or its HTTPS address to access your account.', 'error');
    logoutButton.hidden = true;
    return;
  }
  if (!projectUrl || !publicKey || !sdk || typeof sdk.createClient !== 'function') {
    showStatus('The account service is not configured. Please return to the WiFi page and try again.', 'error');
    logoutButton.hidden = true;
    return;
  }
  if (!schemaReady) {
    showStatus('The WiFi account database is not ready. Please try again later.', 'error');
    logoutButton.hidden = true;
    return;
  }

  let client;
  try {
    client = sdk.createClient(projectUrl, publicKey);
  } catch (error) {
    console.error('Could not initialize Supabase on the WiFi account page:', error);
    showStatus('The account service could not be initialized. Please reload and try again.', 'error');
    logoutButton.hidden = true;
    return;
  }

  client.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') {
      window.location.replace('ryncorp-wifi.html');
    }
  });

  logoutButton.addEventListener('click', async () => {
    logoutButton.disabled = true;
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        console.error('Could not sign out from the WiFi account page:', error);
        showStatus('Sign out failed. Please try again.', 'error');
        logoutButton.disabled = false;
        return;
      }
      window.location.replace('ryncorp-wifi.html');
    } catch (error) {
      console.error('Could not sign out from the WiFi account page:', error);
      showStatus('Sign out failed. Please try again.', 'error');
      logoutButton.disabled = false;
    }
  });

  try {
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) {
      console.error('Could not restore the WiFi account session:', sessionError);
      showStatus('Your account session could not be loaded. Please sign in again.', 'error');
      return;
    }
    if (!sessionData.session) {
      window.location.replace(signInUrl());
      return;
    }

    const user = sessionData.session.user;
    accountEmail = user.email || 'Email unavailable';
    document.getElementById('wifiDashboardEmail').textContent = accountEmail;
    passwordResetButton.disabled = !user.email;
    passwordResetButton.addEventListener('click', async () => {
      if (!user.email) {
        showStatus('A registered email address is required to reset your password.', 'error');
        return;
      }

      passwordResetButton.disabled = true;
      try {
        const { error } = await client.auth.resetPasswordForEmail(user.email, {
          redirectTo: new URL('ryncorp-wifi.html', window.location.href).href
        });
        if (error) {
          console.error('Could not send a WiFi password reset email:', error);
          showStatus('Could not send the password reset email. Please try again later.', 'error');
          passwordResetButton.disabled = false;
          return;
        }
        showStatus('Password reset link sent. Check your email inbox.', 'success');
      } catch (error) {
        console.error('Could not request a WiFi password reset:', error);
        showStatus('Could not send the password reset email. Please try again later.', 'error');
        passwordResetButton.disabled = false;
      }
    });

    const profileResult = await client
      .from('wifi_profiles')
      .select('phone, created_at, last_login_at')
      .eq('id', user.id)
      .maybeSingle();

    if (profileResult.error) {
      console.error('Could not load the WiFi profile:', profileResult.error);
      showStatus('You are signed in, but your profile could not load. Please try reloading.', 'error');
      return;
    }
    if (!profileResult.data) {
      showStatus('Your WiFi profile was not found. Please contact RynCorp support.', 'error');
      return;
    }

    document.getElementById('wifiProfilePhone').textContent = profileResult.data.phone || 'Not provided';
    checkoutPhone.value = profileResult.data.phone || '';
    try {
      const offersResponse = await fetch('/wifi-offers.json', { cache: 'no-store' });
      if (!offersResponse.ok) throw new Error('WiFi offers could not be loaded.');
      const offers = await offersResponse.json();
      renderWifiOffers(offers);
    } catch (error) {
      console.error('Could not load the RynCorp WiFi offers:', error);
      showStatus('WiFi bundle offers could not be loaded. Please reload or contact support.', 'error');
      return;
    }
    document.getElementById('wifiProfileCreated').textContent = formatDate(profileResult.data.created_at);
    document.getElementById('wifiProfileLastLogin').textContent = formatDate(profileResult.data.last_login_at);

    const historyResult = await client
      .from('wifi_login_history')
      .select('signed_in_at')
      .eq('user_id', user.id)
      .order('signed_in_at', { ascending: false })
      .limit(5);

    if (historyResult.error) {
      console.error('Could not load WiFi login history:', historyResult.error);
      showStatus('Your profile loaded, but recent login records could not load.', 'error');
      return;
    }

    displayLoginHistory(historyResult.data || []);
    showStatus('', '');
  } catch (error) {
    console.error('Could not load the WiFi customer dashboard:', error);
    showStatus('Your account details could not be loaded. Please reload and try again.', 'error');
  }
});
