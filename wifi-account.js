document.addEventListener('DOMContentLoaded', async () => {
  const referencePackages = [
    { name: '5-Minute Unlimited', duration: '5 minutes', price: 1 },
    { name: '1-Hour Unlimited', duration: '1 hour', price: 5 },
    { name: '5-Hour Unlimited', duration: '5 hours', price: 10 },
    { name: '12-Hour Unlimited', duration: '12 hours', price: 20 },
    { name: 'Daily Saver Unlimited', duration: '24 hours', price: 30 },
    { name: 'Daily Plus Unlimited', duration: '24 hours', price: 50 },
    { name: 'Weekly Unlimited', duration: '7 days', price: 200 }
  ];
  const status = document.getElementById('wifiDashboardStatus');
  const logoutButton = document.getElementById('wifiDashboardLogout');
  const passwordResetButton = document.getElementById('wifiDashboardPasswordReset');
  const packageList = document.getElementById('wifiReferencePackages');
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

  function renderReferencePackages() {
    const cards = referencePackages.map(plan => {
      const card = document.createElement('article');
      card.className = 'wifi-plan-card';

      const badge = document.createElement('span');
      badge.className = 'wifi-plan-reference-badge';
      badge.textContent = 'Reference sample';

      const name = document.createElement('h3');
      name.textContent = plan.name;

      const duration = document.createElement('p');
      duration.className = 'wifi-plan-duration';
      duration.textContent = `Unlimited access · ${plan.duration}`;

      const price = document.createElement('strong');
      price.className = 'wifi-plan-price';
      price.textContent = `KSh ${plan.price}`;

      card.append(badge, name, duration, price);
      return card;
    });
    packageList.replaceChildren(...cards);
  }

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
    document.getElementById('wifiDashboardEmail').textContent = user.email || 'Email unavailable';
    passwordResetButton.disabled = !user.email;
    renderReferencePackages();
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
