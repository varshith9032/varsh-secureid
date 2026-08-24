/* global Screens */
(function () {
  const app = document.getElementById('app');

  const state = {
    screen: 'login',
    userId: null,
    challengeId: null,
    pendingId: null,
    rememberMe: false,
    channel: 'email',
    expiresIn: null,
    user: null,
    accessToken: null,
    jwtInfo: null,
    protectedInfo: null,
    error: null,
    expired: false,
    attemptsLeft: null,
    invalidCredentials: false,
    info: null,
  };

  async function api(path, options = {}) {
    const res = await fetch(`/api${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      credentials: 'include',
      ...options,
    });
    let data = {};
    try {
      data = await res.json();
    } catch (_) {
      data = {};
    }
    return { ok: res.ok, status: res.status, data };
  }

  function setState(patch) {
    Object.assign(state, patch);
    render();
  }

  function readOtp() {
    const inputs = app.querySelectorAll('[data-otp] input');
    return Array.from(inputs)
      .map((i) => i.value)
      .join('');
  }

  function wireOtpInputs() {
    const inputs = Array.from(app.querySelectorAll('[data-otp] input'));
    inputs.forEach((input, index) => {
      input.addEventListener('input', () => {
        input.value = input.value.replace(/\D/g, '').slice(0, 1);
        if (input.value && index < inputs.length - 1) inputs[index + 1].focus();
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !input.value && index > 0) {
          inputs[index - 1].focus();
        }
      });
      input.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
        text.split('').forEach((ch, i) => {
          if (inputs[i]) inputs[i].value = ch;
        });
        const focusIndex = Math.min(text.length, inputs.length - 1);
        inputs[focusIndex].focus();
      });
    });
    if (inputs[0]) inputs[0].focus();
  }

  function wireCommon() {
    app.querySelectorAll('[data-toggle-password]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const input = btn.parentElement.querySelector('input');
        const showing = input.type === 'text';
        input.type = showing ? 'password' : 'text';
        btn.textContent = showing ? 'Show' : 'Hide';
      });
    });

    app.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const screen = btn.getAttribute('data-nav');
        setState({
          screen,
          error: null,
          expired: false,
          attemptsLeft: null,
          invalidCredentials: false,
          info: null,
        });
      });
    });

    const forgot = app.querySelector('[data-forgot]');
    if (forgot) {
      forgot.addEventListener('click', () => {
        setState({
          error: 'Password reset is not part of this assignment demo.',
          invalidCredentials: false,
        });
      });
    }

    const google = app.querySelector('[data-google]');
    if (google) {
      google.addEventListener('click', () => {
        setState({
          error: 'Google sign-in is UI-only for this assignment.',
          invalidCredentials: false,
        });
      });
    }

    app.querySelectorAll('.method-option').forEach((option) => {
      option.addEventListener('click', () => {
        app.querySelectorAll('.method-option').forEach((o) => o.classList.remove('selected'));
        option.classList.add('selected');
        const radio = option.querySelector('input[type="radio"]');
        if (radio && !radio.disabled) radio.checked = true;
      });
    });
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const identifier = form.identifier.value.trim();
    const password = form.password.value;
    const rememberMe = form.rememberMe.checked;

    const { ok, data } = await api('/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, rememberMe }),
    });

    if (!ok) {
      setState({
        screen: 'login',
        error: data.error || 'Login failed.',
        invalidCredentials: Boolean(data.invalidCredentials),
      });
      return;
    }

    if (data.chooseMethod) {
      setState({
        screen: 'choose-method',
        pendingId: data.pendingId,
        rememberMe,
        error: null,
        invalidCredentials: false,
      });
      return;
    }

    if (data.mfaRequired) {
      setState({
        screen: 'login-otp',
        challengeId: data.challengeId,
        channel: data.method,
        expiresIn: data.expiresIn,
        rememberMe,
        error: null,
        expired: false,
        attemptsLeft: null,
      });
    }
  }

  async function handleMethodSubmit(e) {
    e.preventDefault();
    const method = new FormData(e.target).get('method');
    const { ok, data } = await api('/login/select-mfa', {
      method: 'POST',
      body: JSON.stringify({
        pendingId: state.pendingId,
        method,
        rememberMe: state.rememberMe,
      }),
    });

    if (!ok) {
      setState({ error: data.error || 'Could not start MFA.' });
      return;
    }

    setState({
      screen: 'login-otp',
      challengeId: data.challengeId,
      channel: data.method,
      expiresIn: data.expiresIn,
      error: null,
      expired: false,
      attemptsLeft: null,
    });
  }

  async function handleRegisterSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const payload = {
      username: form.username.value.trim(),
      email: form.email.value.trim(),
      phone: form.phone.value.trim(),
      password: form.password.value,
    };

    const { ok, data } = await api('/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!ok) {
      setState({ error: data.error || 'Registration failed.' });
      return;
    }

    setState({
      screen: 'register-email-otp',
      userId: data.userId,
      challengeId: data.challengeId,
      channel: 'email',
      expiresIn: data.expiresIn,
      error: null,
      expired: false,
      attemptsLeft: null,
    });
  }

  async function handleOtpSubmit(kind, e) {
    e.preventDefault();
    const otp = readOtp();
    if (otp.length !== 6) {
      setState({ error: 'Enter the full 6-digit code.', expired: false });
      return;
    }

    let path = '/verify-email-otp';
    if (kind === 'sms') path = '/verify-sms-otp';
    if (kind === 'login') path = '/verify-login-otp';

    const { ok, data } = await api(path, {
      method: 'POST',
      body: JSON.stringify({ challengeId: state.challengeId, otp }),
    });

    if (!ok) {
      setState({
        error: data.error || 'Verification failed.',
        expired: Boolean(data.expired),
        attemptsLeft: data.attemptsLeft,
      });
      return;
    }

    if (kind === 'email') {
      setState({
        screen: 'register-sms-otp',
        challengeId: data.challengeId,
        channel: 'sms',
        expiresIn: data.expiresIn,
        error: null,
        expired: false,
        attemptsLeft: null,
      });
      return;
    }

    if (kind === 'sms') {
      setState({
        screen: 'mfa-enabled',
        user: data.user,
        error: null,
        expired: false,
        attemptsLeft: null,
      });
      return;
    }

    setState({
      screen: 'dashboard',
      user: data.user,
      accessToken: null,
      jwtInfo: null,
      protectedInfo: null,
      error: null,
      info: null,
    });
  }

  async function handleResend(kind) {
    let path = '/send-email-otp';
    let body = { userId: state.userId, challengeId: state.challengeId };

    if (kind === 'sms') {
      path = '/send-sms-otp';
    }
    if (kind === 'login') {
      path = '/send-login-otp';
      body = { challengeId: state.challengeId, method: state.channel };
    }

    const { ok, data } = await api(path, {
      method: 'POST',
      body: JSON.stringify(body),
    });

    if (!ok) {
      setState({ error: data.error || 'Could not resend code.', expired: false });
      return;
    }

    setState({
      challengeId: data.challengeId,
      expiresIn: data.expiresIn,
      channel: data.method || state.channel,
      error: null,
      expired: false,
      attemptsLeft: null,
      info: null,
    });
  }

  async function handleLogout() {
    await api('/logout', { method: 'POST', body: '{}' });
    setState({
      screen: 'login',
      user: null,
      accessToken: null,
      jwtInfo: null,
      protectedInfo: null,
      challengeId: null,
      pendingId: null,
      error: null,
      info: null,
    });
  }

  async function handleIssueJwt() {
    const { ok, data } = await api('/token', { method: 'POST', body: '{}' });
    if (!ok) {
      setState({ error: data.error || 'Could not issue token.' });
      return;
    }
    setState({
      accessToken: data.accessToken,
      jwtInfo: data.accessToken,
      protectedInfo: null,
      error: null,
      info: 'Short-lived JWT issued. Stored in memory only (not localStorage).',
    });
  }

  async function handleProtected() {
    if (!state.accessToken) {
      setState({ error: 'Issue a JWT first.' });
      return;
    }
    const { ok, data } = await api('/protected', {
      method: 'GET',
      headers: { Authorization: `Bearer ${state.accessToken}` },
    });
    if (!ok) {
      setState({ error: data.error || 'Protected call failed.' });
      return;
    }
    setState({
      protectedInfo: data.message,
      error: null,
    });
  }

  function render() {
    let html = '';
    switch (state.screen) {
      case 'register':
        html = Screens.register({ error: state.error });
        break;
      case 'register-email-otp':
        html = Screens.otp({
          channel: 'email',
          title: 'Email OTP',
          error: state.error,
          expired: state.expired,
          attemptsLeft: state.attemptsLeft,
          expiresIn: state.expiresIn,
        });
        break;
      case 'register-sms-otp':
        html = Screens.otp({
          channel: 'sms',
          title: 'SMS OTP',
          error: state.error,
          expired: state.expired,
          attemptsLeft: state.attemptsLeft,
          expiresIn: state.expiresIn,
        });
        break;
      case 'mfa-enabled':
        html = Screens.mfaEnabled();
        break;
      case 'success':
        html = Screens.registrationSuccess();
        break;
      case 'choose-method':
        html = Screens.chooseMethod({ error: state.error });
        break;
      case 'login-otp':
        html = Screens.otp({
          channel: state.channel,
          title: state.channel === 'email' ? 'Email OTP' : 'SMS OTP',
          error: state.error,
          expired: state.expired,
          attemptsLeft: state.attemptsLeft,
          expiresIn: state.expiresIn,
        });
        break;
      case 'dashboard':
        html = Screens.dashboard({
          user: state.user,
          jwtInfo: state.jwtInfo,
          protectedInfo: state.protectedInfo,
          error: state.error,
          info: state.info,
        });
        break;
      default:
        html = Screens.login({
          error: state.error,
          invalidCredentials: state.invalidCredentials,
        });
    }

    app.innerHTML = html;
    wireCommon();

    const loginForm = app.querySelector('#login-form');
    if (loginForm) loginForm.addEventListener('submit', handleLoginSubmit);

    const registerForm = app.querySelector('#register-form');
    if (registerForm) registerForm.addEventListener('submit', handleRegisterSubmit);

    const methodForm = app.querySelector('#method-form');
    if (methodForm) methodForm.addEventListener('submit', handleMethodSubmit);

    const otpForm = app.querySelector('#otp-form');
    if (otpForm) {
      wireOtpInputs();
      let kind = 'email';
      if (state.screen === 'register-sms-otp') kind = 'sms';
      if (state.screen === 'login-otp') kind = 'login';
      otpForm.addEventListener('submit', (e) => handleOtpSubmit(kind, e));
      const resend = app.querySelector('[data-resend]');
      if (resend) resend.addEventListener('click', () => handleResend(kind));
    }

    const logout = app.querySelector('[data-logout]');
    if (logout) logout.addEventListener('click', handleLogout);

    const issueJwt = app.querySelector('[data-issue-jwt]');
    if (issueJwt) issueJwt.addEventListener('click', handleIssueJwt);

    const callProtected = app.querySelector('[data-call-protected]');
    if (callProtected) callProtected.addEventListener('click', handleProtected);
  }

  async function boot() {
    const { ok, data } = await api('/me');
    if (ok && data.user) {
      setState({ screen: 'dashboard', user: data.user });
      return;
    }
    render();
  }

  boot();
})();
