document.addEventListener('DOMContentLoaded', () => {
  const dialog = document.getElementById('wifiAuthDialog');
  const signInButton = document.getElementById('wifiSignInButton');
  if (!dialog || !signInButton) return;

  const registerButton = document.getElementById('wifiRegisterButton');
  const closeButton = document.getElementById('wifiAuthCloseButton');
  const loggedOutActions = document.getElementById('wifiLoggedOutActions');
  const loggedInActions = document.getElementById('wifiLoggedInActions');
  const loggedInEmail = document.getElementById('wifiLoggedInEmail');
  const accountNotice = document.getElementById('wifiAccountNotice');
  const message = document.getElementById('wifiAuthMessage');
  const tabs = document.getElementById('wifiAuthTabs');
  const panels = {
    login: document.getElementById('wifiLoginPanel'),
    register: document.getElementById('wifiRegisterPanel'),
    recovery: document.getElementById('wifiRecoveryPanel'),
    emailVerification: document.getElementById('wifiEmailOtpPanel'),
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
  let pendingSignupEmail = window.sessionStorage.getItem('ryncorpWifiPendingEmailOtp') || '';

  function isEmailConfirmationReturn() {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    return searchParams.get('type') === 'signup'
      || hashParams.get('type') === 'signup'
      || (searchParams.has('code') && window.localStorage.getItem('ryncorpWifiPendingEmailConfirmation') === '1');
  }

  let emailConfirmationReturn = isEmailConfirmationReturn();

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
    tabs.hidden = view === 'account' || view === 'recovery' || view === 'newPassword' || view === 'emailVerification';
    tabs.querySelectorAll('[data-wifi-auth-view]').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.wifiAuthView === view);
    });
    setMessage('');
  }

  function openDialog(view, trigger) {
    lastTrigger = trigger || document.activeElement;
    const resumeEmailOtp = pendingSignupEmail && (view === 'login' || view === 'register');
    setView(resumeEmailOtp ? 'emailVerification' : view);
    if (!dialog.open) dialog.showModal();
    const isReady = Boolean(client && schemaReady);
    if (!isReady) {
      setMessage(getSetupMessage(), 'error');
    } else if (resumeEmailOtp) {
      setMessage(`Enter the verification code sent to ${pendingSignupEmail}.`, 'success');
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
        accountNotice.textContent = 'Your email has been verified.';
        return;
      }
      if (event === 'SIGNED_IN') {
        navigateToDashboard();
      }
      return;
    }

    if (event === 'SIGNED_OUT') {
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
    return `${window.location.origin}${window.location.pathname}`;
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
          ? 'Please verify your email using the code we sent before signing in.'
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
      pendingSignupEmail = registrationEmail;
      window.sessionStorage.setItem('ryncorpWifiPendingEmailOtp', pendingSignupEmail);
      setView('emailVerification');
      setMessage(`A verification code was sent to ${pendingSignupEmail}. Enter it to finish creating your account.`, 'success');
    }
  });

  document.getElementById('wifiEmailOtpForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!requireClient()) return;
    const form = event.currentTarget;
    if (!pendingSignupEmail) {
      setMessage('Start registration again to request a new verification code.', 'error');
      setView('register');
      return;
    }
    setFormBusy(form, true);
    try {
      const { data, error } = await client.auth.verifyOtp({
        email: pendingSignupEmail,
        token: document.getElementById('wifiEmailOtpCode').value.trim(),
        type: 'signup'
      });
      if (error) {
        setMessage('That verification code is invalid or expired. Check the code or request a new one.', 'error');
        return;
      }
      if (data.session) {
        pendingSignupEmail = '';
        window.sessionStorage.removeItem('ryncorpWifiPendingEmailOtp');
        navigateToDashboard();
      } else {
        pendingSignupEmail = '';
        window.sessionStorage.removeItem('ryncorpWifiPendingEmailOtp');
        setView('login');
        setMessage('Email verified. You can now sign in to your account.', 'success');
      }
    } catch (error) {
      console.error('WiFi email OTP verification failed:', error);
      setMessage('Could not verify the code. Please try again.', 'error');
    } finally {
      setFormBusy(form, false);
    }
  });

  document.getElementById('wifiResendEmailOtp').addEventListener('click', async event => {
    if (!requireClient()) return;
    if (!pendingSignupEmail) {
      setMessage('Start registration again to request a new verification code.', 'error');
      setView('register');
      return;
    }
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const { error } = await client.auth.resend({
        type: 'signup',
        email: pendingSignupEmail,
        options: { emailRedirectTo: redirectUrl() }
      });
      setMessage(error ? 'Could not resend the code. Please wait a moment and try again.' : 'A new verification code has been sent.', error ? 'error' : 'success');
    } catch (error) {
      console.error('Could not resend the WiFi email OTP:', error);
      setMessage('Could not resend the code. Please try again.', 'error');
    } finally {
      button.disabled = false;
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

  if (new URLSearchParams(window.location.search).get('signin') === '1') {
    openDialog('login', signInButton);
  }
});
