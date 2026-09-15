(() => {
  const app = document.getElementById("app");

  const state = {
    screen: "register",
    user: null,
    challengeId: null,
    loginId: null,
    resetId: null,
    method: "authenticator",
    loginMethod: "email",
    expiresAt: 0,
    resendAt: 0,
    attemptsLeft: 3,
    otpStatus: null,
    otpError: "",
    formError: "",
    qrDataUrl: "",
    setupKey: "",
    showSetupKey: false,
    jwt: null,
    protectedResult: null,
    rememberMe: false,
    pendingPhone: "",
    toast: "",
  };

  let timerId = null;
  let jwtMemory = null;

  const ICONS = {
    back: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>`,
    mail: `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>`,
    phone: `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.6a2 2 0 0 1-.4 2.1L8.1 9.6a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.4c.8.3 1.7.5 2.6.6a2 2 0 0 1 1.7 2.1z"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.4 8.4-8 9.5C7.4 20.4 4 17 4 12V6l8-3z"/></svg>`,
    lockMark: `<svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3v6c0 5-3.4 8.4-8 9.5C7.4 20.4 4 17 4 12V6l8-3z"/><rect x="9" y="11" width="6" height="5" rx="1"/><path d="M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`,
    check: `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 12l4 4 8-8"/></svg>`,
    tick: `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12l5 5 9-9"/></svg>`,
    eye: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>`,
    eyeOff: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 3l18 18"/><path d="M10.6 10.6A3 3 0 0 0 12 15a3 3 0 0 0 2.4-1.2"/><path d="M9.9 5.1A11 11 0 0 1 12 5c6.5 0 10 7 10 7a18.7 18.7 0 0 1-3.2 3.9"/><path d="M6.1 6.1C3.6 7.8 2 12 2 12s3.5 7 10 7c1.5 0 2.9-.3 4.1-.8"/></svg>`,
    google: `<svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.5-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.6 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.3 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-1.1 3.2-3.5 5.7-6.5 7.1l.1.1 6.2 5.2C36.8 39.2 44 34 44 24c0-1.3-.1-2.5-.4-3.5z"/></svg>`,
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatPhone(phone) {
    const digits = String(phone || "").replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) {
      const local = digits.slice(2);
      return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
    }
    if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
    return phone || "";
  }

  function fmt(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  async function api(path, options = {}) {
    const res = await fetch(path, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      credentials: "same-origin",
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || "Something went wrong");
      err.data = data;
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function applyChallenge(data) {
    if (data.challengeId) state.challengeId = data.challengeId;
    if (data.expiresAt) state.expiresAt = data.expiresAt;
    if (data.resendAt) state.resendAt = data.resendAt;
    if (data.user) state.user = data.user;
    if (typeof data.attemptsLeft === "number") state.attemptsLeft = data.attemptsLeft;
  }

  function passwordMeta(value) {
    const v = value || "";
    const rules = {
      length: v.length >= 8,
      upper: /[A-Z]/.test(v),
      number: /\d/.test(v),
      special: /[^A-Za-z0-9]/.test(v),
    };
    const score = Object.values(rules).filter(Boolean).length;
    let strength = "weak";
    if (v.length === 0) strength = "";
    else if (score <= 1 || v.length < 8) strength = "weak";
    else if (score < 4) strength = "medium";
    else strength = "strong";
    return { rules, strength, ok: rules.length && rules.upper && rules.number && rules.special && strength !== "weak" };
  }

  function logoMark() {
    return `<span class="logo-mark">${ICONS.shield}</span>`;
  }

  function stepper(active) {
    const labels = [1, 2, 3, 4, 5];
    return `
      <div class="stepper" aria-label="Progress">
        ${labels
          .map((n, i) => {
            const cls = n < active ? "is-done" : n === active ? "is-active" : "";
            return `<div class="step ${cls}">${i ? `<div class="step-line"></div>` : ""}<div class="step-num">${n < active ? ICONS.tick : n}</div></div>`;
          })
          .join("")}
      </div>`;
  }

  function desktopTop(step) {
    return `
      <header class="desktop-top">
        <div class="brand-lockup">${logoMark()} SecureID</div>
        ${stepper(step)}
      </header>`;
  }

  function backBtn(target) {
    return `<button class="back-btn" type="button" data-back="${target}" aria-label="Back">${ICONS.back}</button>`;
  }

  function otpBoxes(error) {
    return `
      <div class="otp-inputs ${error ? "is-error" : ""}" data-otp>
        ${[0, 1, 2, 3, 4, 5]
          .map(
            (i) =>
              `<input type="text" inputmode="numeric" maxlength="1" pattern="[0-9]" aria-label="Digit ${i + 1}" autocomplete="${i === 0 ? "one-time-code" : "off"}" />`
          )
          .join("")}
      </div>`;
  }

  function otpTimers() {
    const now = Date.now();
    const expLeft = state.expiresAt - now;
    const resendLeft = state.resendAt - now;
    const expired = expLeft <= 0;
    return { expired, expLeft, resendLeft };
  }

  function resendBlock(kind) {
    const { expired, expLeft, resendLeft } = otpTimers();
    if (expired && (kind === "email" || kind === "sms" || kind === "login")) {
      return `
        <p class="otp-error">${kind === "login" ? "Code expired" : "This code has expired."}</p>
        <button class="btn btn-primary" type="button" data-resend style="margin-top:12px">Resend New Code</button>`;
    }
    return `
      <p class="timer-row">Code expires in <span class="t" data-expire>${fmt(expLeft)}</span></p>
      ${
        resendLeft > 0
          ? `<p class="resend-row disabled">Resend code (<span data-resend-wait>${fmt(resendLeft)}</span>)</p>`
          : `<p class="resend-row"><button class="link" type="button" data-resend>Resend code</button></p>`
      }`;
  }

  function loginBrand() {
    return `
      <aside class="login-brand">
        <div class="login-brand-inner">
          <div class="login-brand-mark">${ICONS.lockMark}</div>
          <h1>SecureID</h1>
          <p>Secure access you can trust</p>
        </div>
      </aside>`;
  }

  function keypad() {
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"];
    return `
      <div class="keypad">
        <div class="keypad-grid">
          ${keys
            .map((k) => {
              if (k === "") return `<span></span>`;
              if (k === "del") return `<button type="button" class="key muted" data-key="del" aria-label="Delete">⌫</button>`;
              return `<button type="button" class="key" data-key="${k}">${k}</button>`;
            })
            .join("")}
        </div>
      </div>`;
  }

  function ruleItem(ok, label) {
    return `<div class="rule ${ok ? "ok" : ""}"><span class="dot">${ok ? ICONS.tick : ""}</span>${label}</div>`;
  }

  function screens() {
    const u = state.user || {};
    const error = state.otpStatus === "invalid" || state.otpStatus === "max_attempts";
    const expired = state.otpStatus === "expired" || (state.expiresAt && Date.now() > state.expiresAt && state.screen.includes("otp"));

    if (state.screen === "register") {
      return {
        layout: "auth",
        step: 1,
        html: `
          <button class="back-btn hide-desktop" type="button" data-back="login" aria-label="Back">${ICONS.back}</button>
          <div class="register-grid">
            <div>
              <h1 class="screen-title left-title">Create your account</h1>
              <p class="screen-sub left-sub">Let's get you started</p>
              ${state.formError ? `<div class="alert-inline">${escapeHtml(state.formError)}</div>` : ""}
              <form id="register-form" novalidate>
                <div class="field">
                  <label for="fullName">Full Name</label>
                  <input id="fullName" name="name" type="text" autocomplete="name" placeholder="Priya Sharma" required />
                </div>
                <div class="field">
                  <label for="email">Email</label>
                  <input id="email" name="email" type="email" autocomplete="email" placeholder="priya.sharma@email.com" required />
                </div>
                <div class="field">
                  <label for="phone">Mobile Number</label>
                  <div class="phone-row">
                    <div class="phone-prefix">+91</div>
                    <input id="phone" name="phone" type="tel" inputmode="numeric" maxlength="10" placeholder="98765 43210" autocomplete="tel-national" required />
                  </div>
                </div>
                <div class="field">
                  <label for="password">Password</label>
                  <div class="password-wrap">
                    <input id="password" name="password" type="password" autocomplete="new-password" required />
                    <button type="button" class="toggle-password" data-toggle-password aria-label="Show password">${ICONS.eye}</button>
                  </div>
                </div>
              </form>
            </div>
            <div class="register-side">
              <div class="strength" id="strength-wrap" hidden>
                <div class="strength-bar" id="strength-bar"><span></span></div>
                <div class="strength-label" id="strength-label"></div>
              </div>
              <div class="rules">
                <div class="rules-title">Password must contain:</div>
                ${ruleItem(false, "At least 8 characters")}
                ${ruleItem(false, "1 uppercase letter")}
                ${ruleItem(false, "1 number")}
                ${ruleItem(false, "1 special character")}
              </div>
              <label class="checkbox" style="margin: 12px 0 18px">
                <input type="checkbox" name="acceptedTerms" form="register-form" />
                <span>I agree to the <button class="link" type="button">Terms &amp; Conditions</button> and <button class="link" type="button">Privacy Policy</button></span>
              </label>
              <button class="btn btn-primary" type="submit" form="register-form" id="register-submit">Create Account</button>
              <p class="footer-text">Already have an account? <button class="link" type="button" data-nav="login">Login</button></p>
            </div>
          </div>`,
      };
    }

    if (state.screen === "email-otp") {
      const iconCls = error || expired ? "red" : "blue";
      return {
        layout: "auth",
        step: 2,
        html: `
          <div class="otp-card">
            ${backBtn("register")}
            <div class="icon-badge ${iconCls}">${ICONS.mail}</div>
            <h1 class="screen-title otp-title">Verify your email</h1>
            <p class="screen-sub">We have sent a 6-digit code to<br><strong>${escapeHtml(u.email || "")}</strong></p>
            ${state.otpStatus === "max_attempts" ? `<div class="banner-error">Maximum attempts reached.<br>Please request a new code.</div>` : ""}
            ${otpBoxes(error)}
            ${error && state.otpStatus === "invalid" ? `<p class="otp-error">Incorrect code. Please try again.</p><p class="otp-hint">You have ${state.attemptsLeft} attempt${state.attemptsLeft === 1 ? "" : "s"} left.</p>` : ""}
            ${resendBlock("email")}
            <p class="helper-link">Didn't receive the code?</p>
          </div>`,
      };
    }

    if (state.screen === "sms-otp") {
      const iconCls = error || expired ? "red" : "green";
      return {
        layout: "auth",
        step: 3,
        html: `
          <div class="otp-card">
            ${backBtn("email-otp")}
            <div class="icon-badge ${iconCls}">${ICONS.phone}</div>
            <h1 class="screen-title otp-title">Verify your mobile</h1>
            <p class="screen-sub">We have sent a 6-digit code to<br><strong>${escapeHtml(formatPhone(u.phone))}</strong></p>
            ${state.otpStatus === "max_attempts" ? `<div class="banner-error">Maximum attempts reached.<br>Please request a new code.</div>` : ""}
            ${otpBoxes(error)}
            ${error && state.otpStatus === "invalid" ? `<p class="otp-error">Incorrect code. Please try again.</p><p class="otp-hint">You have ${state.attemptsLeft} attempt${state.attemptsLeft === 1 ? "" : "s"} left.</p>` : ""}
            ${resendBlock("sms")}
            <p class="helper-link">Wrong number? <button class="link" type="button" data-nav="change-phone">Change</button></p>
          </div>`,
      };
    }

    if (state.screen === "change-phone") {
      return {
        layout: "auth",
        step: 3,
        html: `
          <div class="otp-card">
            ${backBtn("sms-otp")}
            <h1 class="screen-title otp-title">Change mobile number</h1>
            <p class="screen-sub">We'll send a new verification code</p>
            <form id="phone-form">
              <div class="field">
                <label for="phone">Mobile Number</label>
                <div class="phone-row">
                  <div class="phone-prefix">+91</div>
                  <input id="phone" name="phone" type="tel" maxlength="10" inputmode="numeric" required />
                </div>
              </div>
              <button class="btn btn-primary" type="submit">Send code</button>
            </form>
          </div>`,
      };
    }

    if (state.screen === "mfa-setup") {
      const m = state.method;
      return {
        layout: "auth",
        step: 4,
        html: `
          <div class="otp-card">
            ${backBtn("sms-otp")}
            <div class="icon-badge purple">${ICONS.shield}</div>
            <h1 class="screen-title otp-title">Set up Multi-Factor Auth</h1>
            <p class="screen-sub">Add an extra layer of security<br>to protect your account</p>
            <div class="method-list">
              <button type="button" class="method ${m === "authenticator" ? "is-active" : ""}" data-method="authenticator">
                <span class="method-icon">${ICONS.shield}</span>
                <span class="method-copy"><b>Authenticator App</b><span>Google Authenticator / Authy</span></span>
                <span class="radio"></span>
              </button>
              <button type="button" class="method ${m === "sms" ? "is-active" : ""}" data-method="sms">
                <span class="method-icon">${ICONS.phone}</span>
                <span class="method-copy"><b>SMS Authentication</b><span>Receive codes on your mobile</span></span>
                <span class="radio"></span>
              </button>
              <button type="button" class="method ${m === "email" ? "is-active" : ""}" data-method="email">
                <span class="method-icon">${ICONS.mail}</span>
                <span class="method-copy"><b>Email Authentication</b><span>Receive codes on your email</span></span>
                <span class="radio"></span>
              </button>
            </div>
            <button class="btn btn-primary" type="button" data-mfa-continue>Continue</button>
          </div>`,
      };
    }

    if (state.screen === "mfa-qr") {
      return {
        layout: "auth",
        step: 4,
        html: `
          <div class="otp-card">
            ${backBtn("mfa-setup")}
            <h1 class="screen-title otp-title">Scan QR Code</h1>
            <p class="screen-sub">Open your authenticator app and<br>scan this QR code</p>
            <div class="qr-wrap"><img src="${state.qrDataUrl}" alt="Authenticator QR code" /></div>
            ${state.showSetupKey ? `<div class="setup-key">${escapeHtml(state.setupKey)}</div>` : ""}
            <p class="helper-link"><button class="link" type="button" data-toggle-key>${state.showSetupKey ? "Hide setup key" : "Can't scan? Enter setup key"}</button></p>
            <div class="btn-row">
              <button class="btn btn-secondary" type="button" data-nav="mfa-setup">Back</button>
              <button class="btn btn-primary" type="button" data-nav="mfa-verify">Continue</button>
            </div>
          </div>`,
      };
    }

    if (state.screen === "mfa-verify") {
      const iconCls = error ? "red" : "purple";
      const isTotp = state.method === "authenticator";
      return {
        layout: "auth",
        step: 4,
        html: `
          <div class="otp-card">
            ${backBtn(isTotp ? "mfa-qr" : "mfa-setup")}
            <div class="icon-badge ${iconCls}">${ICONS.shield}</div>
            <h1 class="screen-title otp-title">Enter the 6-digit code</h1>
            <p class="screen-sub">${isTotp ? "from your authenticator app" : `sent to ${escapeHtml(state.method === "sms" ? formatPhone(u.phone) : u.email || "")}`}</p>
            ${otpBoxes(error)}
            ${error ? `<p class="otp-error">Invalid code. Please try again.</p>` : ""}
            ${isTotp ? "" : resendBlock("mfa")}
            <p class="helper-link">${isTotp ? `Can't access your app?` : "Didn't receive the code?"}</p>
          </div>`,
      };
    }

    if (state.screen === "register-success") {
      return {
        layout: "auth",
        step: 5,
        html: `
          <div class="otp-card">
            <div class="icon-badge lg-check">${ICONS.check}</div>
            <h1 class="screen-title otp-title">Account created!</h1>
            <p class="screen-sub">Your account has been created<br>successfully and MFA is enabled.</p>
            <div class="success-list">
              <div class="success-item"><span class="tick">${ICONS.tick}</span> Email verified</div>
              <div class="success-item"><span class="tick">${ICONS.tick}</span> Mobile verified</div>
              <div class="success-item"><span class="tick">${ICONS.tick}</span> MFA enabled</div>
            </div>
            <button class="btn btn-primary" type="button" data-nav="login">Continue to Login</button>
          </div>`,
      };
    }

    if (state.screen === "login") {
      const invalid = state.otpStatus === "invalid_credentials";
      return {
        layout: "login",
        html: `
          <div class="login-hero-icon ${invalid ? "is-error" : ""}">${invalid ? ICONS.shield : ICONS.lock}</div>
          <h1 class="screen-title">Welcome back!</h1>
          <p class="screen-sub">Login to your account</p>
          ${invalid ? `<p class="otp-error" style="margin-bottom:14px">Invalid email or password. Please try again.</p>` : ""}
          ${state.formError && !invalid ? `<div class="alert-inline">${escapeHtml(state.formError)}</div>` : ""}
          <form id="login-form" novalidate>
            <div class="field">
              <label for="identifier">Email or Username</label>
              <input id="identifier" name="identifier" type="text" autocomplete="username" class="${invalid ? "is-error" : ""}" value="${escapeHtml(state.loginIdentifier || "")}" required />
            </div>
            <div class="field">
              <label for="login-password">Password</label>
              <div class="password-wrap">
                <input id="login-password" name="password" type="password" autocomplete="current-password" class="${invalid ? "is-error" : ""}" required />
                <button type="button" class="toggle-password" data-toggle-password aria-label="Show password">${ICONS.eye}</button>
              </div>
            </div>
            <div class="row-between">
              <label class="checkbox"><input type="checkbox" name="rememberMe" /> Remember me</label>
              <button type="button" class="link" data-nav="forgot">Forgot password?</button>
            </div>
            <button class="btn btn-primary" type="submit">Login</button>
          </form>
          <div class="divider">or</div>
          <button type="button" class="btn btn-google" data-google>${ICONS.google} Continue with Google</button>
          <p class="footer-text">New here? <button class="link" type="button" data-nav="register">Create an account</button></p>`,
      };
    }

    if (state.screen === "login-method") {
      const m = state.loginMethod;
      return {
        layout: "login",
        html: `
          ${backBtn("login")}
          <h1 class="screen-title">Verify your identity</h1>
          <p class="screen-sub">Choose a method to continue</p>
          <div class="method-list">
            <button type="button" class="method ${m === "email" ? "is-active" : ""}" data-login-method="email">
              <span class="method-icon">${ICONS.mail}</span>
              <span class="method-copy"><b>Email OTP</b><span>Receive a code on your email</span></span>
            </button>
            <button type="button" class="method ${m === "sms" ? "is-active" : ""}" data-login-method="sms">
              <span class="method-icon">${ICONS.phone}</span>
              <span class="method-copy"><b>SMS OTP</b><span>Receive a code on your mobile</span></span>
            </button>
            <button type="button" class="method ${m === "authenticator" ? "is-active" : ""}" data-login-method="authenticator">
              <span class="method-icon">${ICONS.shield}</span>
              <span class="method-copy"><b>Authenticator App</b><span>Use code from authenticator app</span></span>
            </button>
          </div>
          <button class="btn btn-primary" type="button" data-login-continue>Continue</button>`,
      };
    }

    if (state.screen === "login-otp") {
      const iconCls = error || expired ? "red" : state.loginMethod === "sms" ? "green" : "blue";
      const title =
        state.loginMethod === "sms" ? "SMS Verification" : state.loginMethod === "authenticator" ? "Authenticator" : "Email Verification";
      const dest =
        state.loginMethod === "sms"
          ? formatPhone(u.phone)
          : state.loginMethod === "authenticator"
            ? "your authenticator app"
            : u.email || "";
      return {
        layout: "login",
        keypad: state.loginMethod !== "authenticator",
        html: `
          <div class="otp-center">
            ${backBtn("login-method")}
            <div class="icon-badge ${iconCls}">${state.loginMethod === "sms" ? ICONS.phone : state.loginMethod === "authenticator" ? ICONS.shield : ICONS.mail}</div>
            <h1 class="screen-title otp-title">${title}</h1>
            <p class="screen-sub">Enter the 6-digit code ${state.loginMethod === "authenticator" ? "from" : "sent to"}<br><strong>${escapeHtml(dest)}</strong></p>
            ${state.otpStatus === "max_attempts" ? `<div class="banner-error">Maximum attempts reached. Please request a new code.</div>` : ""}
            ${otpBoxes(error)}
            ${error && state.otpStatus === "invalid" ? `<p class="otp-error">Incorrect code. Please try again.</p><p class="otp-hint">You have ${state.attemptsLeft} attempt${state.attemptsLeft === 1 ? "" : "s"} left.</p>` : ""}
            ${state.loginMethod === "authenticator" ? "" : resendBlock("login")}
            <p class="helper-link">Didn't receive the code?</p>
          </div>`,
      };
    }

    if (state.screen === "forgot") {
      return {
        layout: "login",
        html: `
          ${backBtn("login")}
          <div class="icon-badge blue">${ICONS.mail}</div>
          <h1 class="screen-title">Forgot password?</h1>
          <p class="screen-sub">Enter your email and we'll send a reset code</p>
          ${state.formError ? `<div class="alert-inline">${escapeHtml(state.formError)}</div>` : ""}
          <form id="forgot-form">
            <div class="field">
              <label for="email">Email</label>
              <input id="email" name="email" type="email" required />
            </div>
            <button class="btn btn-primary" type="submit">Send code</button>
          </form>`,
      };
    }

    if (state.screen === "forgot-otp") {
      return {
        layout: "login",
        keypad: true,
        html: `
          <div class="otp-center">
            ${backBtn("forgot")}
            <div class="icon-badge ${error ? "red" : "blue"}">${ICONS.mail}</div>
            <h1 class="screen-title otp-title">Email Verification</h1>
            <p class="screen-sub">Enter the 6-digit code sent to<br><strong>${escapeHtml(state.forgotEmail || "")}</strong></p>
            ${otpBoxes(error)}
            ${error ? `<p class="otp-error">${escapeHtml(state.otpError || "Incorrect code. Please try again.")}</p>` : ""}
            ${resendBlock("login")}
          </div>`,
      };
    }

    if (state.screen === "forgot-reset") {
      return {
        layout: "login",
        html: `
          ${backBtn("login")}
          <h1 class="screen-title">Set a new password</h1>
          <p class="screen-sub">Use a strong password to protect your account</p>
          ${state.formError ? `<div class="alert-inline">${escapeHtml(state.formError)}</div>` : ""}
          <form id="reset-form">
            <div class="field">
              <label for="password">New password</label>
              <div class="password-wrap">
                <input id="password" name="password" type="password" autocomplete="new-password" required />
                <button type="button" class="toggle-password" data-toggle-password aria-label="Show password">${ICONS.eye}</button>
              </div>
            </div>
            <div class="strength" id="strength-wrap" hidden>
              <div class="strength-bar" id="strength-bar"><span></span></div>
              <div class="strength-label" id="strength-label"></div>
            </div>
            <button class="btn btn-primary" type="submit">Update password</button>
          </form>`,
      };
    }

    if (state.screen === "dashboard") {
      const user = state.user || {};
      return {
        layout: "dash",
        html: `
          <div class="dash">
            <header class="dash-bar">
              <div class="dash-brand">${logoMark()} SecureID</div>
              <button class="btn btn-secondary" type="button" data-logout style="width:auto;padding:0 16px;height:40px">Log out</button>
            </header>
            <div class="dash-body">
              <div class="dash-card">
                <h2>Welcome, ${escapeHtml(user.name || "there")}</h2>
                <p class="screen-sub" style="text-align:left;margin:0">You are signed in with a secure session cookie.</p>
                <div class="meta">
                  <div><span>Email</span><b>${escapeHtml(user.email || "")}</b></div>
                  <div><span>Mobile</span><b>${escapeHtml(formatPhone(user.phone))}</b></div>
                  <div><span>MFA</span><b>${user.mfaEnabled ? `Enabled (${escapeHtml(user.mfaMethod || "")})` : "Off"}</b></div>
                </div>
              </div>
              <div class="dash-card">
                <h2>JWT protected API</h2>
                <p class="screen-sub" style="text-align:left;margin:0 0 16px">Issue a short-lived token (kept in memory, not localStorage) and call /api/protected.</p>
                <button class="btn btn-primary" type="button" data-issue-jwt style="max-width:260px">Issue JWT</button>
                ${state.jwt ? `<div class="jwt-box">${escapeHtml(state.jwt)}</div>` : ""}
                ${state.jwt ? `<button class="btn btn-secondary" type="button" data-call-protected style="max-width:260px;margin-top:12px">Call /api/protected</button>` : ""}
                ${state.protectedResult ? `<div class="jwt-box">${escapeHtml(JSON.stringify(state.protectedResult, null, 2))}</div>` : ""}
              </div>
            </div>
          </div>`,
      };
    }

    return { layout: "auth", html: `<p>Unknown screen</p>` };
  }

  function render() {
    const view = screens();
    const toast = state.toast ? `<div class="toast">${escapeHtml(state.toast)}</div>` : "";

    if (view.layout === "dash") {
      app.innerHTML = view.html + toast;
      bind();
      return;
    }

    if (view.layout === "login") {
      app.innerHTML = `
        <div class="layout-login">
          ${loginBrand()}
          <main class="login-main ${view.keypad ? "has-keypad" : ""}">
            ${view.html}
            ${view.keypad ? keypad() : ""}
          </main>
        </div>${toast}`;
    } else {
      app.innerHTML = `
        <div class="layout-auth">
          ${desktopTop(view.step || 1)}
          <main class="auth-main">
            <div class="auth-card">${view.html}</div>
          </main>
          <div class="page-footer">© 2024 SecureID. All rights reserved.</div>
        </div>${toast}`;
    }
    bind();
    startTimers();
  }

  function go(screen, extra = {}) {
    Object.assign(state, extra, { screen, formError: extra.formError || "", toast: extra.toast || state.toast });
    if (!("otpStatus" in extra)) state.otpStatus = extra.clearOtp === false ? state.otpStatus : extra.otpStatus || null;
    render();
  }

  function readOtp() {
    return [...document.querySelectorAll("[data-otp] input")].map((i) => i.value).join("");
  }

  function wireOtp(onComplete) {
    const box = document.querySelector("[data-otp]");
    if (!box) return;
    const inputs = [...box.querySelectorAll("input")];
    inputs.forEach((input, idx) => {
      input.addEventListener("input", (e) => {
        const v = e.target.value.replace(/\D/g, "").slice(-1);
        e.target.value = v;
        if (v && inputs[idx + 1]) inputs[idx + 1].focus();
        if (readOtp().length === 6) onComplete(readOtp());
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !input.value && inputs[idx - 1]) {
          inputs[idx - 1].focus();
          inputs[idx - 1].value = "";
        }
      });
      input.addEventListener("paste", (e) => {
        e.preventDefault();
        const text = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
        text.split("").forEach((ch, i) => {
          if (inputs[i]) inputs[i].value = ch;
        });
        if (text.length === 6) onComplete(text);
        else if (inputs[text.length]) inputs[text.length].focus();
      });
    });
    inputs[0]?.focus();

    document.querySelectorAll("[data-key]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-key");
        if (key === "del") {
          for (let i = inputs.length - 1; i >= 0; i--) {
            if (inputs[i].value) {
              inputs[i].value = "";
              inputs[i].focus();
              break;
            }
          }
          return;
        }
        const empty = inputs.find((i) => !i.value);
        if (empty) {
          empty.value = key;
          const next = inputs[inputs.indexOf(empty) + 1];
          if (next) next.focus();
          if (readOtp().length === 6) onComplete(readOtp());
        }
      });
    });
  }

  function wirePasswordToggle() {
    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = btn.parentElement.querySelector("input");
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        btn.innerHTML = show ? ICONS.eyeOff : ICONS.eye;
        btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
      });
    });
  }

  function wireStrength(selector = "#password") {
    const input = document.querySelector(selector);
    if (!input) return;
    const wrap = document.getElementById("strength-wrap");
    const bar = document.getElementById("strength-bar");
    const label = document.getElementById("strength-label");
    const rulesBox = document.querySelector(".rules");

    const update = () => {
      const meta = passwordMeta(input.value);
      if (wrap && bar && label) {
        if (!input.value) {
          wrap.hidden = true;
        } else {
          wrap.hidden = false;
          bar.className = `strength-bar ${meta.strength}`;
          label.className = `strength-label ${meta.strength}`;
          label.textContent = meta.strength ? meta.strength[0].toUpperCase() + meta.strength.slice(1) : "";
        }
      }
      if (rulesBox) {
        const items = [
          meta.rules.length,
          meta.rules.upper,
          meta.rules.number,
          meta.rules.special,
        ];
        [...rulesBox.querySelectorAll(".rule")].forEach((el, i) => {
          el.classList.toggle("ok", items[i]);
          el.querySelector(".dot").innerHTML = items[i] ? ICONS.tick : "";
        });
      }
    };
    input.addEventListener("input", update);
    document.querySelector('[name="acceptedTerms"]')?.addEventListener("change", update);
    update();
  }

  async function handleOtp(code) {
    try {
      if (state.screen === "email-otp") {
        const data = await api("/api/verify-email-otp", { method: "POST", body: { challengeId: state.challengeId, otp: code } });
        applyChallenge(data);
        state.otpStatus = null;
        go("sms-otp");
      } else if (state.screen === "sms-otp") {
        const data = await api("/api/verify-sms-otp", { method: "POST", body: { challengeId: state.challengeId, otp: code } });
        applyChallenge(data);
        state.otpStatus = null;
        go("mfa-setup");
      } else if (state.screen === "mfa-verify") {
        const data = await api("/api/mfa/verify", {
          method: "POST",
          body: { userId: state.user.id, otp: code, challengeId: state.challengeId, method: state.method },
        });
        applyChallenge(data);
        state.otpStatus = null;
        go("register-success");
      } else if (state.screen === "login-otp") {
        const data = await api("/api/verify-login-otp", {
          method: "POST",
          body: { loginId: state.loginId, otp: code, challengeId: state.challengeId },
        });
        applyChallenge(data);
        state.otpStatus = null;
        go("dashboard");
      } else if (state.screen === "forgot-otp") {
        const data = await api("/api/forgot/verify", { method: "POST", body: { challengeId: state.challengeId, otp: code } });
        state.resetId = data.resetId;
        state.otpStatus = null;
        go("forgot-reset");
      }
    } catch (err) {
      state.otpError = err.message;
      state.otpStatus = err.data?.status || "invalid";
      state.attemptsLeft = err.data?.attemptsLeft ?? state.attemptsLeft;
      applyChallenge(err.data || {});
      render();
    }
  }

  async function resend() {
    try {
      let data;
      if (state.screen === "email-otp") {
        data = await api("/api/send-email-otp", { method: "POST", body: { challengeId: state.challengeId, userId: state.user?.id } });
      } else if (state.screen === "sms-otp") {
        data = await api("/api/send-sms-otp", { method: "POST", body: { challengeId: state.challengeId, userId: state.user?.id } });
      } else if (state.screen === "mfa-verify") {
        data = await api("/api/mfa/setup", { method: "POST", body: { userId: state.user.id, method: state.method } });
      } else if (state.screen === "login-otp") {
        data = await api("/api/send-login-otp", { method: "POST", body: { loginId: state.loginId, method: state.loginMethod } });
      } else if (state.screen === "forgot-otp") {
        data = await api("/api/forgot", { method: "POST", body: { email: state.forgotEmail } });
      }
      if (data) {
        applyChallenge(data);
        state.otpStatus = null;
        state.otpError = "";
        render();
      }
    } catch (err) {
      state.formError = err.message;
      render();
    }
  }

  function bind() {
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", () => {
        const to = el.getAttribute("data-nav");
        if (to === "login") {
          state.otpStatus = null;
          state.formError = "";
        }
        go(to);
      });
    });
    document.querySelectorAll("[data-back]").forEach((el) => {
      el.addEventListener("click", () => go(el.getAttribute("data-back")));
    });

    wirePasswordToggle();
    if (state.screen === "register" || state.screen === "forgot-reset") wireStrength();

    const registerForm = document.getElementById("register-form");
    if (registerForm) {
      registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(registerForm);
        const terms = registerForm.querySelector('[name="acceptedTerms"]') || document.querySelector('[name="acceptedTerms"]');
        const payload = {
          name: fd.get("name"),
          email: fd.get("email"),
          phone: fd.get("phone"),
          password: fd.get("password"),
          acceptedTerms: Boolean(terms?.checked),
        };
        const meta = passwordMeta(payload.password);
        if (!meta.ok) {
          state.formError = "Password must be at least Medium strength and meet every requirement.";
          render();
          return;
        }
        try {
          const data = await api("/api/register", { method: "POST", body: payload });
          applyChallenge(data);
          state.otpStatus = null;
          go("email-otp");
        } catch (err) {
          state.formError = err.message;
          render();
        }
      });
    }

    const loginForm = document.getElementById("login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(loginForm);
        try {
          const data = await api("/api/login", {
            method: "POST",
            body: {
              identifier: fd.get("identifier"),
              password: fd.get("password"),
              rememberMe: Boolean(fd.get("rememberMe")),
            },
          });
          applyChallenge(data);
          state.loginId = data.loginId;
          state.loginIdentifier = "";
          state.rememberMe = Boolean(fd.get("rememberMe"));
          state.loginMethod = "email";
          state.otpStatus = null;
          go("login-method");
        } catch (err) {
          state.loginIdentifier = String(fd.get("identifier") || "");
          state.otpStatus = err.data?.status || "invalid_credentials";
          state.formError = err.message;
          render();
        }
      });
    }

    const phoneForm = document.getElementById("phone-form");
    if (phoneForm) {
      phoneForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const phone = new FormData(phoneForm).get("phone");
        try {
          const data = await api("/api/update-phone", { method: "POST", body: { userId: state.user.id, phone } });
          applyChallenge(data);
          state.otpStatus = null;
          go("sms-otp");
        } catch (err) {
          state.formError = err.message;
          render();
        }
      });
    }

    const forgotForm = document.getElementById("forgot-form");
    if (forgotForm) {
      forgotForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = new FormData(forgotForm).get("email");
        try {
          const data = await api("/api/forgot", { method: "POST", body: { email } });
          applyChallenge(data);
          state.forgotEmail = email;
          state.otpStatus = null;
          go("forgot-otp");
        } catch (err) {
          state.formError = err.message;
          render();
        }
      });
    }

    const resetForm = document.getElementById("reset-form");
    if (resetForm) {
      resetForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const password = new FormData(resetForm).get("password");
        try {
          await api("/api/forgot/reset", { method: "POST", body: { resetId: state.resetId, password } });
          state.toast = "Password updated. Please log in.";
          go("login");
        } catch (err) {
          state.formError = err.message;
          render();
        }
      });
    }

    document.querySelectorAll("[data-method]").forEach((el) => {
      el.addEventListener("click", () => {
        state.method = el.getAttribute("data-method");
        render();
      });
    });
    document.querySelectorAll("[data-login-method]").forEach((el) => {
      el.addEventListener("click", () => {
        state.loginMethod = el.getAttribute("data-login-method");
        render();
      });
    });

    document.querySelector("[data-mfa-continue]")?.addEventListener("click", async () => {
      try {
        const data = await api("/api/mfa/setup", { method: "POST", body: { userId: state.user.id, method: state.method } });
        applyChallenge(data);
        state.qrDataUrl = data.qrDataUrl || "";
        state.setupKey = data.setupKey || "";
        go(data.next === "mfa-qr" ? "mfa-qr" : "mfa-verify");
      } catch (err) {
        state.formError = err.message;
        render();
      }
    });

    document.querySelector("[data-login-continue]")?.addEventListener("click", async () => {
      try {
        const data = await api("/api/send-login-otp", { method: "POST", body: { loginId: state.loginId, method: state.loginMethod } });
        applyChallenge(data);
        state.otpStatus = null;
        go("login-otp");
      } catch (err) {
        state.formError = err.message;
        render();
      }
    });

    document.querySelector("[data-toggle-key]")?.addEventListener("click", () => {
      state.showSetupKey = !state.showSetupKey;
      render();
    });

    document.querySelector("[data-resend]")?.addEventListener("click", resend);
    document.querySelector("[data-google]")?.addEventListener("click", () => {
      state.toast = "Google sign-in is visual-only for this assignment.";
      render();
      setTimeout(() => {
        state.toast = "";
        const t = document.querySelector(".toast");
        if (t) t.remove();
      }, 2500);
    });

    document.querySelector("[data-logout]")?.addEventListener("click", async () => {
      await api("/api/logout", { method: "POST" });
      jwtMemory = null;
      state.jwt = null;
      state.protectedResult = null;
      state.user = null;
      go("login");
    });

    document.querySelector("[data-issue-jwt]")?.addEventListener("click", async () => {
      const data = await api("/api/token", { method: "POST" });
      jwtMemory = data.token;
      state.jwt = data.token;
      render();
    });

    document.querySelector("[data-call-protected]")?.addEventListener("click", async () => {
      try {
        const data = await api("/api/protected", {
          method: "GET",
          headers: { Authorization: `Bearer ${jwtMemory || state.jwt}` },
        });
        state.protectedResult = data;
        render();
      } catch (err) {
        state.protectedResult = { error: err.message };
        render();
      }
    });

    wireOtp(handleOtp);
  }

  function startTimers() {
    if (timerId) clearInterval(timerId);
    const needs = document.querySelector("[data-expire], [data-resend-wait]");
    if (!needs) return;
    timerId = setInterval(() => {
      const exp = document.querySelector("[data-expire]");
      const wait = document.querySelector("[data-resend-wait]");
      const now = Date.now();
      if (exp) exp.textContent = fmt(state.expiresAt - now);
      if (wait) wait.textContent = fmt(state.resendAt - now);
      if (state.expiresAt && now > state.expiresAt && state.otpStatus !== "expired") {
        state.otpStatus = "expired";
        render();
      } else if (wait && now > state.resendAt) {
        render();
      }
    }, 250);
  }

  async function boot() {
    try {
      const data = await api("/api/me");
      state.user = data.user;
      go("dashboard");
    } catch {
      go("register");
    }
  }

  boot();
})();
