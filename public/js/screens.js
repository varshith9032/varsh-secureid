/* global Screens */
(function (global) {
  function lockIcon() {
    return `
      <div class="mobile-lock" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.75">
          <rect x="5" y="11" width="14" height="10" rx="2"></rect>
          <path d="M8 11V8a4 4 0 0 1 8 0v3"></path>
        </svg>
      </div>`;
  }

  function alertHtml(type, message) {
    if (!message) return '';
    return `<div class="alert alert-${type}" role="alert">${escapeHtml(message)}</div>`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function otpBoxes(error) {
    return `
      <div class="otp-inputs ${error ? 'is-error' : ''}" data-otp>
        ${[0, 1, 2, 3, 4, 5]
          .map(
            (i) =>
              `<input type="text" inputmode="numeric" maxlength="1" pattern="[0-9]" aria-label="Digit ${i + 1}" autocomplete="one-time-code" />`
          )
          .join('')}
      </div>`;
  }

  const Screens = {
    login({ error, invalidCredentials } = {}) {
      return `
        ${lockIcon()}
        <h2 class="screen-title">Welcome back</h2>
        <p class="screen-sub">Sign in to your SecureID account</p>
        ${alertHtml('error', error)}
        <form id="login-form" novalidate>
          <div class="field">
            <label for="login-id">Email or Username</label>
            <input id="login-id" name="identifier" type="text" autocomplete="username" class="${invalidCredentials ? 'is-error' : ''}" required />
          </div>
          <div class="field">
            <label for="login-password">Password</label>
            <div class="password-wrap">
              <input id="login-password" name="password" type="password" autocomplete="current-password" class="${invalidCredentials ? 'is-error' : ''}" required />
              <button type="button" class="toggle-password" data-toggle-password aria-label="Show password">Show</button>
            </div>
          </div>
          <div class="row-between">
            <label class="checkbox"><input type="checkbox" name="rememberMe" /> Remember me</label>
            <button type="button" class="link" data-forgot>Forgot password?</button>
          </div>
          <button type="submit" class="btn btn-primary">Login</button>
        </form>
        <div class="divider">or</div>
        <button type="button" class="btn btn-google" data-google>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.5-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.3 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.5 7.1l.1.1 6.2 5.2C36.8 39.2 44 34 44 24c0-1.3-.1-2.5-.4-3.5z"/></svg>
          Continue with Google
        </button>
        <p class="footer-text">Don't have an account? <button type="button" class="link" data-nav="register">Create an account</button></p>
      `;
    },

    register({ error } = {}) {
      return `
        ${lockIcon()}
        <h2 class="screen-title">Create account</h2>
        <p class="screen-sub">Register with SecureID and enable MFA</p>
        ${alertHtml('error', error)}
        <form id="register-form" novalidate>
          <div class="field">
            <label for="reg-username">Username</label>
            <input id="reg-username" name="username" type="text" autocomplete="username" required />
          </div>
          <div class="field">
            <label for="reg-email">Email</label>
            <input id="reg-email" name="email" type="email" autocomplete="email" required />
          </div>
          <div class="field">
            <label for="reg-phone">Phone</label>
            <input id="reg-phone" name="phone" type="tel" placeholder="+919876543210" autocomplete="tel" required />
          </div>
          <div class="field">
            <label for="reg-password">Password</label>
            <div class="password-wrap">
              <input id="reg-password" name="password" type="password" autocomplete="new-password" minlength="8" required />
              <button type="button" class="toggle-password" data-toggle-password aria-label="Show password">Show</button>
            </div>
          </div>
          <button type="submit" class="btn btn-primary">Create account</button>
        </form>
        <p class="footer-text">Already have an account? <button type="button" class="link" data-nav="login">Login</button></p>
      `;
    },

    chooseMethod({ error } = {}) {
      return `
        ${lockIcon()}
        <h2 class="screen-title">Verify your identity</h2>
        <p class="screen-sub">Choose how you want to receive your one-time code</p>
        ${alertHtml('error', error)}
        <form id="method-form">
          <div class="method-list">
            <label class="method-option selected">
              <input type="radio" name="method" value="email" checked />
              <span class="method-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
              </span>
              <span class="method-text"><strong>Email OTP</strong><span>Code sent to your email</span></span>
            </label>
            <label class="method-option">
              <input type="radio" name="method" value="sms" />
              <span class="method-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/></svg>
              </span>
              <span class="method-text"><strong>SMS OTP</strong><span>Code sent to your phone</span></span>
            </label>
            <label class="method-option" style="opacity:0.55;pointer-events:none">
              <input type="radio" name="method" value="authenticator" disabled />
              <span class="method-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
              </span>
              <span class="method-text"><strong>Authenticator App</strong><span>Coming soon</span></span>
            </label>
          </div>
          <button type="submit" class="btn btn-primary">Continue</button>
        </form>
        <p class="footer-text"><button type="button" class="link" data-nav="login">Back to login</button></p>
      `;
    },

    otp({
      channel = 'email',
      title,
      subtitle,
      error,
      expired,
      attemptsLeft,
      expiresIn,
    } = {}) {
      const heading = title || (channel === 'email' ? 'Email verification' : 'SMS verification');
      const sub =
        subtitle ||
        (channel === 'email'
          ? 'Enter the 6-digit code sent to your email'
          : 'Enter the 6-digit code sent to your phone');
      let alert = '';
      if (expired) {
        alert = alertHtml('error', 'Code expired. Request a new code.');
      } else if (error) {
        const extra =
          typeof attemptsLeft === 'number'
            ? ` You have ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} left.`
            : '';
        alert = alertHtml('error', error + extra);
      }

      return `
        ${lockIcon()}
        <h2 class="screen-title">${escapeHtml(heading)}</h2>
        <p class="screen-sub">${escapeHtml(sub)}</p>
        ${alert}
        <form id="otp-form">
          ${otpBoxes(Boolean(error) || expired)}
          <p class="otp-meta">${
            expired
              ? 'This code is no longer valid.'
              : expiresIn
                ? `Code expires in about ${expiresIn} seconds.`
                : 'Code expires shortly.'
          }</p>
          <button type="submit" class="btn btn-primary" ${expired ? 'disabled' : ''}>Verify</button>
          <button type="button" class="btn btn-secondary" data-resend>Resend code</button>
        </form>
      `;
    },

    mfaEnabled() {
      return `
        ${lockIcon()}
        <div class="success-icon" aria-hidden="true">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <h2 class="screen-title">MFA enabled</h2>
        <p class="screen-sub">Email and SMS verification are complete. Your account is protected with multi-factor authentication.</p>
        <button type="button" class="btn btn-primary" data-nav="success">Continue</button>
      `;
    },

    registrationSuccess() {
      return `
        ${lockIcon()}
        <div class="success-icon" aria-hidden="true">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6 9 17l-5-5"/></svg>
        </div>
        <h2 class="screen-title">Registration successful</h2>
        <p class="screen-sub">Your SecureID account is ready. Sign in to continue.</p>
        <button type="button" class="btn btn-primary" data-nav="login">Go to Login</button>
      `;
    },

    dashboard({ user, jwtInfo, protectedInfo, error, info } = {}) {
      return `
        <div class="dashboard-card">
          <h2>Signed in</h2>
          <p>Welcome to your SecureID session.</p>
          ${alertHtml('error', error)}
          ${alertHtml('info', info)}
          <dl class="user-meta">
            <dt>Username</dt><dd>${escapeHtml(user.username)}</dd>
            <dt>Email</dt><dd>${escapeHtml(user.email)}</dd>
            <dt>Phone</dt><dd>${escapeHtml(user.phone)}</dd>
            <dt>MFA</dt><dd>${user.mfaEnabled ? 'Enabled' : 'Disabled'}</dd>
          </dl>
          <button type="button" class="btn btn-primary" data-issue-jwt>Get JWT (/api/token)</button>
          <button type="button" class="btn btn-secondary" data-call-protected ${jwtInfo ? '' : 'disabled'}>Call protected API</button>
          <button type="button" class="btn btn-secondary" data-logout>Logout</button>
          ${jwtInfo ? `<div class="jwt-box">${escapeHtml(jwtInfo)}</div>` : ''}
          ${protectedInfo ? `<div class="alert alert-success" style="margin-top:12px">${escapeHtml(protectedInfo)}</div>` : ''}
        </div>
      `;
    },
  };

  global.Screens = Screens;
})(window);
