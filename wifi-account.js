document.addEventListener('DOMContentLoaded', async () => {
  const status = document.getElementById('wifiDashboardStatus');
  const logoutButton = document.getElementById('wifiDashboardLogout');
  const passwordResetButton = document.getElementById('wifiDashboardPasswordReset');
  const passwordPanel = document.getElementById('wifiPasswordPanel');
  const passwordForm = document.getElementById('wifiPasswordForm');
  const passwordStatus = document.getElementById('wifiPasswordStatus');
  const passwordSubmitButton = document.getElementById('wifiPasswordSubmit');
  const editProfilePanel = document.getElementById('wifiEditProfilePanel');
  const editProfileButton = document.getElementById('wifiEditProfileButton');
  const editProfileForm = document.getElementById('wifiEditProfileForm');
  const editProfileStatus = document.getElementById('wifiEditProfileStatus');
  const editProfileSubmitButton = document.getElementById('wifiEditProfileSubmit');
  const checkoutDialog = document.getElementById('wifiPurchaseDialog');
  const checkoutForm = document.getElementById('wifiBundleCheckoutForm');
  const checkoutPhone = document.getElementById('wifiMpesaPhone');
  const checkoutStatus = document.getElementById('wifiPurchaseStatus');
  const checkoutButton = document.getElementById('wifiBundlePayButton');
  const activationContact = document.getElementById('wifiActivationContact');
  const menuToggle = document.getElementById('wifiDashboardMenuToggle');
  const menu = document.getElementById('wifiDashboardMenu');
  const buyBundleButton = document.getElementById('wifiBuyBundleButton');
  const requestedOfferId = new URLSearchParams(window.location.search).get('offer');
  const profilePanel = document.getElementById('wifiProfile');
  const profileButtons = [
    document.getElementById('wifiProfileButton'),
    document.getElementById('wifiMenuProfileButton')
  ];
  const devicesPanel = document.getElementById('wifiDevices');
  const devicesButton = document.getElementById('wifiDevicesButton');
  const purchasedPlansPanel = document.getElementById('wifiPurchasedPlans');
  const purchasedPlansButton = document.getElementById('wifiPurchasedPlansButton');
  const reloadDashboardButton = document.getElementById('wifiReloadDashboard');
  const installationButton = document.getElementById('wifiRequestInstallationButton');
  const installationPanel = document.getElementById('wifiInstallationPanel');
  const installationBackButton = document.getElementById('wifiInstallationBack');
  const installationLocationButton = document.getElementById('wifiInstallLocationButton');
  const installationCoordinates = document.getElementById('wifiInstallCoordinates');
  const installationLocationStatus = document.getElementById('wifiInstallLocationStatus');
  const installationForm = document.getElementById('wifiInstallationForm');
  const installationStatus = document.getElementById('wifiInstallationStatus');
  const installationWhatsappLink = document.getElementById('wifiInstallationWhatsapp');
  const installationSubmitButton = document.getElementById('wifiInstallationSubmit');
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
    const url = new URL('ryncorp-wifi.html', window.location.href);
    url.searchParams.set('signin', '1');
    if (requestedOfferId) url.searchParams.set('offer', requestedOfferId);
    return url.href;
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

  function openWifiCheckout(offer) {
    if (!offer) return;
    selectedOffer = offer;
    document.getElementById('wifiSelectedBundle').textContent = `${offer.name} · ${offer.duration}`;
    document.getElementById('wifiSelectedPrice').textContent = `Amount to pay: KSh ${offer.price}`;
    activationContact.hidden = true;
    setCheckoutStatus('', '');
    if (!checkoutDialog.open) checkoutDialog.showModal();
    checkoutPhone.focus({ preventScroll: true });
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
  profileButtons[0].addEventListener('click', () => togglePanel(profilePanel, profileButtons, true));
  profileButtons[1].addEventListener('click', () => {
    setPanelOpen(profilePanel, profileButtons, true, true);
    setMenuOpen(false);
  });
  devicesButton.addEventListener('click', () => togglePanel(devicesPanel, [devicesButton], true));
  purchasedPlansButton.addEventListener('click', () => togglePanel(purchasedPlansPanel, [purchasedPlansButton], true));
  passwordResetButton.addEventListener('click', () => togglePanel(passwordPanel, [passwordResetButton], true));
  editProfileButton.addEventListener('click', () => togglePanel(editProfilePanel, [editProfileButton], true));
  installationButton.addEventListener('click', () => togglePanel(installationPanel, [installationButton], true));
  installationBackButton.addEventListener('click', () => {
    setPanelOpen(installationPanel, [installationButton], false, false);
    installationButton.focus();
  });
  reloadDashboardButton.addEventListener('click', () => window.location.reload());
  buyBundleButton.addEventListener('click', () => window.location.assign('wifi-offers.html'));

  installationLocationButton.addEventListener('click', () => {
    if (!navigator.geolocation) {
      installationLocationStatus.textContent = 'Location is unavailable in this browser. Please contact RynCorp for help.';
      installationLocationStatus.dataset.state = 'error';
      return;
    }

    installationLocationButton.disabled = true;
    installationLocationStatus.textContent = 'Getting your current location...';
    delete installationLocationStatus.dataset.state;
    navigator.geolocation.getCurrentPosition(position => {
      const latitude = position.coords.latitude.toFixed(6);
      const longitude = position.coords.longitude.toFixed(6);
      installationCoordinates.value = `${latitude}, ${longitude}`;
      installationLocationStatus.textContent = `Location captured: ${latitude}, ${longitude}`;
      installationLocationStatus.dataset.state = 'success';
      installationLocationButton.disabled = false;
    }, error => {
      console.error('Could not get the WiFi installation location:', error);
      installationLocationStatus.textContent = 'Could not get your location. Allow location access and try again.';
      installationLocationStatus.dataset.state = 'error';
      installationLocationButton.disabled = false;
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });

  installationForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!installationCoordinates.value) {
      installationLocationStatus.textContent = 'Please add your current location before submitting.';
      installationLocationStatus.dataset.state = 'error';
      installationLocationButton.focus();
      return;
    }

    const formData = new FormData(installationForm);
    const location = installationCoordinates.value;
    const mapsLink = `https://maps.google.com/?q=${encodeURIComponent(location)}`;
    const message = [
      'Hello RynCorp, I would like to request WiFi installation.',
      `Name: ${formData.get('name')}`,
      `Phone number: ${formData.get('phone')}`,
      `Number of rooms: ${formData.get('rooms')}`,
      `Building name: ${formData.get('building') || 'Not provided'}`,
      'Landlord or caretaker approval: Yes',
      `Location: ${mapsLink}`
    ].join('\n');
    const whatsappUrl = `https://wa.me/254715990127?text=${encodeURIComponent(message)}`;
    installationWhatsappLink.href = whatsappUrl;
    installationWhatsappLink.hidden = false;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    installationStatus.textContent = 'Your request is ready in WhatsApp. Send it there to complete your request; if it did not open, use the link below.';
    installationStatus.dataset.state = 'success';
    installationSubmitButton.disabled = false;
  });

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
    document.getElementById('wifiProfileUsername').textContent = accountEmail;
    document.getElementById('wifiProfileEmail').textContent = accountEmail;
    document.getElementById('wifiProfileName').textContent = user.user_metadata?.full_name || 'Not provided';
    document.getElementById('wifiEditFullName').value = user.user_metadata?.full_name || '';
    document.getElementById('wifiEditEmail').value = user.email || '';
    passwordResetButton.disabled = !user.email;

    passwordForm.addEventListener('submit', async event => {
      event.preventDefault();
      const oldPassword = document.getElementById('wifiOldPassword').value;
      const newPassword = document.getElementById('wifiNewPassword').value;
      const confirmPassword = document.getElementById('wifiConfirmPassword').value;
      if (newPassword !== confirmPassword) {
        passwordStatus.textContent = 'The new passwords do not match.';
        passwordStatus.dataset.state = 'error';
        return;
      }

      passwordSubmitButton.disabled = true;
      passwordStatus.textContent = 'Verifying your current password...';
      passwordStatus.dataset.state = 'pending';
      try {
        const verification = await client.auth.signInWithPassword({ email: user.email, password: oldPassword });
        if (verification.error) {
          passwordStatus.textContent = 'The old password is incorrect.';
          passwordStatus.dataset.state = 'error';
          return;
        }
        const update = await client.auth.updateUser({ password: newPassword });
        if (update.error) {
          passwordStatus.textContent = update.error.message || 'Could not update your password.';
          passwordStatus.dataset.state = 'error';
          return;
        }
        passwordForm.reset();
        passwordStatus.textContent = 'Your password has been changed.';
        passwordStatus.dataset.state = 'success';
      } catch (error) {
        console.error('Could not change the WiFi account password:', error);
        passwordStatus.textContent = 'Could not change your password. Please try again.';
        passwordStatus.dataset.state = 'error';
      } finally {
        passwordSubmitButton.disabled = false;
      }
    });

    editProfileForm.addEventListener('submit', async event => {
      event.preventDefault();
      const fullName = document.getElementById('wifiEditFullName').value.trim();
      const newEmail = document.getElementById('wifiEditEmail').value.trim();
      editProfileSubmitButton.disabled = true;
      editProfileStatus.textContent = 'Saving your profile...';
      editProfileStatus.dataset.state = 'pending';
      try {
        const updates = { data: { full_name: fullName } };
        if (newEmail.toLowerCase() !== String(user.email || '').toLowerCase()) updates.email = newEmail;
        const { error } = await client.auth.updateUser(updates);
        if (error) {
          editProfileStatus.textContent = error.message || 'Could not save your profile.';
          editProfileStatus.dataset.state = 'error';
          return;
        }
        document.getElementById('wifiProfileName').textContent = fullName || 'Not provided';
        if (newEmail.toLowerCase() !== String(user.email || '').toLowerCase()) {
          editProfileStatus.textContent = 'Name saved. Check your new email to confirm the address change.';
        } else {
          editProfileStatus.textContent = 'Your profile has been updated.';
        }
        editProfileStatus.dataset.state = 'success';
      } catch (error) {
        console.error('Could not update the WiFi account profile:', error);
        editProfileStatus.textContent = 'Could not save your profile. Please try again.';
        editProfileStatus.dataset.state = 'error';
      } finally {
        editProfileSubmitButton.disabled = false;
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
      const requestedOffer = offers.find(offer => offer.id === requestedOfferId);
      if (requestedOffer) openWifiCheckout(requestedOffer);
    } catch (error) {
      console.error('Could not load the RynCorp WiFi offers:', error);
      showStatus('WiFi bundle offers could not be loaded. Please reload or contact support.', 'error');
      return;
    }
    document.getElementById('wifiProfileCreated').textContent = formatDate(profileResult.data.created_at);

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
