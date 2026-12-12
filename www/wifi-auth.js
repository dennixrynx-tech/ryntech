document.addEventListener('DOMContentLoaded', () => {
  const dialog = document.getElementById('wifiAuthDialog');
  const signInButton = document.getElementById('wifiSignInButton');
  if (!dialog || !signInButton) return;

  const registerButton = document.getElementById('wifiRegisterButton');
  const closeButton = document.getElementById('wifiAuthCloseButton');
  const loggedOutActions = document.getElementById('wifiLoggedOutActions');
  const loggedInActions = document.getElementById('wifiLoggedInActions');
  const loggedInEmail = document.getElementById('wifiLoggedInEmail');
  const resendConfirmationButton = document.getElementById('wifiResendConfirmationButton');
  const loginEmail = document.getElementById('wifiLoginEmail');
  const accountNotice = document.getElementById('wifiAccountNotice');
  const message = document.getElementById('wifiAuthMessage');
  const tabs = document.getElementById('wifiAuthTabs');
  const panels = {
    login: document.getElementById('wifiLoginPanel'),
    register: document.getElementById('wifiRegisterPanel'),
    recovery: document.getElementById('wifiRecoveryPanel'),
    newPassword: document.getElementById('wifiNewPasswordPanel')
  };
  const config = window.RYNCORP_SUPABASE_CONFIG;
  const sdk = window.supabase;
  const projectUrl = config && typeof config.url === 'string' ? config.url.trim() : '';
  const publicKey = config && typeof config.anonKey === 'string' ? config.anonKey.trim() : '';
  const isHttpPage = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  const hasConfig = /^https?:\/\//i.test(projectUrl) && publicKey.length > 0;
  const schemaReady = window.RYNCORP_SUPABASE_SCHEMA_READY === true;
  let client = null;
  let lastTrigger = null;
  let navigatingToDashboard = false;
  let idleDashboardRedirectEnabled = false;
  let idleDashboardRedirectTimer = null;
  const idleDashboardRedirectMs = 30 * 1000;

  function scheduleIdleDashboardRedirect() {
    if (!idleDashboardRedirectEnabled) return;
    window.clearTimeout(idleDashboardRedirectTimer);
    idleDashboardRedirectTimer = window.setTimeout(() => {
      window.location.assign('wifi-account.html');
    }, idleDashboardRedirectMs);
  }

  ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'scroll'].forEach(eventName => {
    window.addEventListener(eventName, scheduleIdleDashboardRedirect, { passive: true });
  });

  function isEmailConfirmationReturn() {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    return searchParams.get('type') === 'signup'
      || hashParams.get('type') === 'signup'
      || searchParams.has('code');
  }

  function hasEmailConfirmationError() {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    return ['error', 'error_code'].some(key => searchParams.has(key) || hashParams.has(key));
  }

  let emailConfirmationReturn = isEmailConfirmationReturn();
  const emailConfirmationError = hasEmailConfirmationError();

  if (!isHttpPage) {
    accountNotice.textContent = 'Account access requires opening the site through localhost or its HTTPS address.';
  } else if (!hasConfig) {
    accountNotice.textContent = 'Secure account setup is pending. Configure Supabase before customers create accounts.';
  } else if (!sdk || typeof sdk.createClient !== 'function') {
    accountNotice.textContent = 'The Supabase client could not load. Check the internet connection and reload.';
  } else {
    try {
      client = sdk.createClient(projectUrl, publicKey);
      accountNotice.textContent = schemaReady
        ? 'Sign in to access your private RynCorp WiFi account.'
        : getSetupMessage();
    } catch (error) {
      console.error('Could not initialize Supabase:', error);
      accountNotice.textContent = 'Account service configuration is invalid. Check supabase-config.js.';
    }
  }

  function setMessage(text, state) {
    message.textContent = text || '';
    if (state) {
      message.dataset.state = state;
    } else {
      delete message.dataset.state;
    }
  }

  function setView(view) {
    Object.keys(panels).forEach(name => {
      panels[name].classList.toggle('active', name === view);
    });
    tabs.hidden = view === 'account' || view === 'recovery' || view === 'newPassword';
    tabs.querySelectorAll('[data-wifi-auth-view]').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.wifiAuthView === view);
    });
    setMessage('');
  }

  function openDialog(view, trigger) {
    lastTrigger = trigger || document.activeElement;
    setView(view);
    if (!dialog.open) dialog.showModal();
    const isReady = Boolean(client && schemaReady);
    if (!isReady) {
      setMessage(getSetupMessage(), 'error');
    } else {
      setMessage('');
    }
  }

  function getSetupMessage() {
    if (!isHttpPage) {
      return 'Open the site through localhost or its HTTPS address to use secure accounts.';
    }
    if (!hasConfig) {
      return 'Supabase is not configured yet. Add the project URL and public anon key to supabase-config.js.';
    }
    if (!sdk || typeof sdk.createClient !== 'function') {
      return 'The Supabase client is unavailable. Check your internet connection and reload.';
    }
    if (!schemaReady) {
      return 'Run supabase/wifi-auth.sql in Supabase, then set RYNCORP_SUPABASE_SCHEMA_READY to true in supabase-config.js.';
    }
    return 'The Supabase client could not be initialized. Check supabase-config.js.';
  }

  function showLoggedOut() {
    loggedOutActions.hidden = false;
    loggedInActions.hidden = true;
    loggedInEmail.textContent = '';
    accountNotice.textContent = client && schemaReady
      ? 'Sign in to access your private RynCorp WiFi account.'
      : getSetupMessage();
  }

  function showLoggedIn(user) {
    loggedOutActions.hidden = true;
    loggedInActions.hidden = false;
    loggedInEmail.textContent = user.email || 'Signed in';
    accountNotice.textContent = 'Your account is signed in on this device.';
  }

  function handleAuthState(event, session) {
    if (event === 'PASSWORD_RECOVERY' && session && session.user) {
      showLoggedIn(session.user);
      openDialog('newPassword');
      setMessage('Choose a new password for your account.');
      return;
    }
    if (event === 'PASSWORD_RECOVERY') {
      showLoggedOut();
      openDialog('login');
      setMessage('This password reset link is invalid or expired. Request a new one.', 'error');
      return;
    }

    if (session && session.user) {
      showLoggedIn(session.user);
      if (emailConfirmationReturn) {
        emailConfirmationReturn = false;
        window.localStorage.removeItem('ryncorpWifiPendingEmailConfirmation');
        clearEmailConfirmationUrl();
        accountNotice.textContent = 'Your email has been verified.';
        return;
      }
      if (event === 'SIGNED_IN') {
        navigateToDashboard();
      } else if (event === 'INITIAL_SESSION') {
        idleDashboardRedirectEnabled = true;
        scheduleIdleDashboardRedirect();
      }
      return;
    }

    if (event === 'SIGNED_OUT') {
      idleDashboardRedirectEnabled = false;
      window.clearTimeout(idleDashboardRedirectTimer);
      showLoggedOut();
      if (dialog.open) setView('login');
    }
  }

  function requireClient() {
    if (client && schemaReady) return true;
    setMessage(getSetupMessage(), 'error');
    return false;
  }

  function setFormBusy(form, busy) {
    form.setAttribute('aria-busy', String(busy));
    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = busy;
  }

  function redirectUrl() {
    const url = new URL(window.location.href);
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
      return 'https://ryntech.onrender.com/ryncorp-wifi.html';
    }
    return `${url.origin}${url.pathname}`;
  }

  function clearEmailConfirmationUrl() {
    const url = new URL(window.location.href);
    ['code', 'type', 'error', 'error_code', 'error_description'].forEach(key => url.searchParams.delete(key));
    url.hash = '';
    window.history.replaceState({}, document.title, `${url.pathname}${url.search}`);
  }

  function navigateToDashboard() {
    if (navigatingToDashboard) return;
    navigatingToDashboard = true;
    const dashboardUrl = new URL('wifi-account.html', window.location.href);
    const selectedOffer = new URLSearchParams(window.location.search).get('offer');
    if (selectedOffer) dashboardUrl.searchParams.set('offer', selectedOffer);
    window.location.assign(dashboardUrl.href);
  }

  signInButton.addEventListener('click', () => openDialog('login', signInButton));
  registerButton.addEventListener('click', () => openDialog('register', registerButton));
  document.getElementById('wifiMyAccountButton').addEventListener('click', async () => {
    if (!requireClient()) return;
    try {
      const { data, error } = await client.auth.getSession();
      if (error) {
        console.error('Could not restore the WiFi session:', error);
        setMessage('Your account details could not be loaded. Please try again.', 'error');
      } else if (data.session) {
        navigateToDashboard();
      } else {
        openDialog('login', document.getElementById('wifiMyAccountButton'));
        setMessage('Your session has ended. Please sign in again.', 'error');
      }
    } catch (error) {
      console.error('Could not load the WiFi account:', error);
      setMessage('Account details could not be loaded. Please reload and try again.', 'error');
    }
  });
  document.getElementById('wifiLogoutButton').addEventListener('click', async () => {
    if (!requireClient()) return;
    try {
      const { error } = await client.auth.signOut();
      if (error) {
        console.error('Could not sign out of the WiFi account:', error);
        setMessage('Sign out failed. Please try again.', 'error');
        return;
      }
      setMessage('You have signed out.', 'success');
    } catch (error) {
      console.error('Could not sign out of the WiFi account:', error);
      setMessage('Sign out failed. Please try again.', 'error');
    }
  });
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    setMessage('');
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  });

  tabs.querySelectorAll('[data-wifi-auth-view]').forEach(tab => {
    tab.addEventListener('click', () => setView(tab.dataset.wifiAuthView));
  });
  document.querySelectorAll('#wifiAuthDialog [data-wifi-auth-view]').forEach(link => {
    if (link.closest('#wifiAuthTabs')) return;
    link.addEventListener('click', () => setView(link.dataset.wifiAuthView));
  });
  document.getElementById('wifiForgotPasswordButton').addEventListener('click', () => setView('recovery'));

  if (resendConfirmationButton) {
    resendConfirmationButton.addEventListener('click', async () => {
      if (!requireClient()) return;
      const email = loginEmail.value.trim();
      if (!email) {
        setMessage('Enter the email address you used to register first.', 'error');
        loginEmail.focus();
        return;
      }

      resendConfirmationButton.disabled = true;
      try {
        const { error } = await client.auth.resend({
          type: 'signup',
          email,
          options: { emailRedirectTo: redirectUrl() }
        });
        if (error) {
          console.error('WiFi email confirmation resend failed:', error);
          setMessage('Could not request a new confirmation email. Check the address and try again.', 'error');
          return;
        }
        setMessage('If this account still needs confirmation, a new email has been requested. Check your inbox and spam folder.', 'success');
      } catch (error) {
        console.error('WiFi email confirmation resend could not reach Supabase:', error);
        setMessage('The account service could not be reached. Please try again.', 'error');
      } finally {
        resendConfirmationButton.disabled = false;
      }
    });
  }

  document.getElementById('wifiLoginForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!requireClient()) return;
    const form = event.currentTarget;
    setFormBusy(form, true);
    let result;
    try {
      result = await client.auth.signInWithPassword({
        email: document.getElementById('wifiLoginEmail').value.trim(),
        password: document.getElementById('wifiLoginPassword').value
      });
    } catch (error) {
      console.error('WiFi sign-in could not reach Supabase:', error);
      setMessage('The account service could not be reached. Please try again.', 'error');
      return;
    } finally {
      setFormBusy(form, false);
    }
    const { error } = result;
    if (error) {
      console.error('WiFi sign-in failed:', error);
      const errorMessage = typeof error.message === 'string' ? error.message.toLowerCase() : '';
      const confirmationRequired = error.code === 'email_not_confirmed'
        || errorMessage.includes('email not confirmed');
      setMessage(
        confirmationRequired
          ? 'Please confirm your email using the link we sent before signing in.'
          : 'The email or password was not accepted. Check your details and try again.',
        'error'
      );
      return;
    }
    navigateToDashboard();
  });

  document.getElementById('wifiRegisterForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!requireClient()) return;
    const form = event.currentTarget;
    const registrationEmail = document.getElementById('wifiRegisterEmail').value.trim();
    setFormBusy(form, true);
    let result;
    try {
      result = await client.auth.signUp({
        email: registrationEmail,
        password: document.getElementById('wifiRegisterPassword').value,
        options: {
          data: {
            phone: document.getElementById('wifiRegisterPhone').value.trim(),
            referral_code: document.getElementById('wifiReferralCode').value.trim() || null
          },
          emailRedirectTo: redirectUrl()
        }
      });
    } catch (error) {
      console.error('WiFi account registration could not reach Supabase:', error);
      setMessage('The account service could not be reached. Please try again.', 'error');
      return;
    } finally {
      setFormBusy(form, false);
    }
    const { data, error } = result;
    if (error) {
      console.error('WiFi account registration failed:', error);
      setMessage('Registration could not be completed. Check your details or sign in if you already have an account.', 'error');
      return;
    }
    form.reset();
    if (data.session && data.user) {
      navigateToDashboard();
    } else {
      window.localStorage.setItem('ryncorpWifiPendingEmailConfirmation', '1');
      loginEmail.value = registrationEmail;
      setView('login');
      setMessage('Account request received. If email confirmation is enabled, check your inbox and spam folder for the link.', 'success');
    }
  });

  document.getElementById('wifiRecoveryForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!requireClient()) return;
    const form = event.currentTarget;
    setFormBusy(form, true);
    let result;
    try {
      result = await client.auth.resetPasswordForEmail(
        document.getElementById('wifiRecoveryEmail').value.trim(),
        { redirectTo: redirectUrl() }
      );
    } catch (error) {
      console.error('WiFi password reset could not reach Supabase:', error);
      setMessage('The account service could not be reached. Please try again.', 'error');
      return;
    } finally {
      setFormBusy(form, false);
    }
    const { error } = result;
    if (error) {
      console.error('WiFi password reset request failed:', error);
      setMessage('Could not send the reset email. Check the address and try again.', 'error');
      return;
    }
    setMessage('If an account matches that email, a password reset link has been sent.', 'success');
  });

  document.getElementById('wifiNewPasswordForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!requireClient()) return;
    const form = event.currentTarget;
    setFormBusy(form, true);
    let result;
    try {
      result = await client.auth.updateUser({
        password: document.getElementById('wifiNewPassword').value
      });
    } catch (error) {
      console.error('WiFi password update could not reach Supabase:', error);
      setMessage('The account service could not be reached. Please try again.', 'error');
      return;
    } finally {
      setFormBusy(form, false);
    }
    const { error } = result;
    if (error) {
      console.error('WiFi password update failed:', error);
      setMessage(`Password update failed: ${error.message}`, 'error');
      return;
    }
    form.reset();
    navigateToDashboard();
  });

  if (client && schemaReady) {
    client.auth.onAuthStateChange(handleAuthState);
  } else {
    showLoggedOut();
  }

  if (emailConfirmationError) {
    window.localStorage.removeItem('ryncorpWifiPendingEmailConfirmation');
    openDialog('login', signInButton);
    setMessage('This verification link is invalid or has expired. Use "Resend confirmation email" to request a new one.', 'error');
  } else if (new URLSearchParams(window.location.search).get('signin') === '1') {
    openDialog('login', signInButton);
  }
});
