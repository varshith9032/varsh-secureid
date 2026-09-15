'use strict';

const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const store = require('./lib/store');
const {
  createChallenge,
  getChallenge,
  verifyChallenge,
  invalidateUserChallenges,
  publicChallenge,
} = require('./lib/otp');
const {
  COOKIE,
  createSession,
  getSession,
  destroySession,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
} = require('./lib/session');
const { issueToken, requireJwt } = require('./lib/jwt');
const { setupAuthenticator, verifyTotp } = require('./lib/totp');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    mfaEnabled: user.mfaEnabled,
    mfaMethod: user.mfaMethod || null,
    registrationComplete: user.registrationComplete,
  };
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`;
  if (String(phone || '').startsWith('+') && digits.length >= 10) return `+${digits}`;
  return digits ? `+${digits}` : '';
}

function formatPhoneDisplay(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    const local = digits.slice(2);
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
  }
  return phone;
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function passwordIssues(password) {
  const value = String(password || '');
  return {
    length: value.length >= 8,
    upper: /[A-Z]/.test(value),
    number: /\d/.test(value),
    special: /[^A-Za-z0-9]/.test(value),
  };
}

function passwordStrength(password) {
  const issues = passwordIssues(password);
  const score = Object.values(issues).filter(Boolean).length;
  if (score <= 1 || String(password || '').length < 8) return 'weak';
  if (score < 4) return 'medium';
  return 'strong';
}

function isStrongEnough(password) {
  const issues = passwordIssues(password);
  return issues.length && issues.upper && issues.number && issues.special;
}

function findUserByLogin(identifier) {
  const raw = String(identifier || '').trim();
  if (!raw) return null;
  const email = normalizeEmail(raw);
  if (store.usersByEmail.has(email)) return store.usersByEmail.get(email);
  const phone = normalizePhone(raw);
  for (const user of store.users.values()) {
    if (user.phone === phone) return user;
    if (user.name && user.name.toLowerCase() === raw.toLowerCase()) return user;
  }
  return null;
}

function getUser(id) {
  return store.users.get(id) || null;
}

function saveUser(user) {
  store.users.set(user.id, user);
  store.usersByEmail.set(user.email, user);
}

function jsonError(res, status, error, extra = {}) {
  return res.status(status).json({ error, ...extra });
}

function challengeState(challenge) {
  if (!challenge) return {};
  return publicChallenge(challenge, {
    destination: challenge.destination,
  });
}

// POST /api/register
app.post('/api/register', async (req, res) => {
  try {
    const { name, email, phone, password, acceptedTerms } = req.body || {};
    if (!name || String(name).trim().length < 2) {
      return jsonError(res, 400, 'Please enter your full name.');
    }
    const emailNorm = normalizeEmail(email);
    if (!isValidEmail(emailNorm)) {
      return jsonError(res, 400, 'Please enter a valid email address.');
    }
    const phoneNorm = normalizePhone(phone);
    if (!isValidPhone(phoneNorm)) {
      return jsonError(res, 400, 'Please enter a valid mobile number.');
    }
    if (!acceptedTerms) {
      return jsonError(res, 400, 'Please agree to the Terms & Conditions and Privacy Policy.');
    }
    if (!isStrongEnough(password) || passwordStrength(password) === 'weak') {
      return jsonError(res, 400, 'Password is not strong enough. Use 8+ characters with uppercase, number, and special character.');
    }
    if (store.usersByEmail.has(emailNorm)) {
      return jsonError(res, 409, 'An account with this email already exists.');
    }

    const user = {
      id: crypto.randomUUID(),
      name: String(name).trim(),
      email: emailNorm,
      phone: phoneNorm,
      passwordHash: await bcrypt.hash(password, 10),
      emailVerified: false,
      phoneVerified: false,
      mfaEnabled: false,
      mfaMethod: null,
      totpSecret: null,
      registrationComplete: false,
      failedAttempts: 0,
      lockedUntil: 0,
      createdAt: Date.now(),
    };
    saveUser(user);

    invalidateUserChallenges(user.id, 'register-email');
    const challenge = createChallenge({
      userId: user.id,
      channel: 'email',
      purpose: 'register-email',
      destination: user.email,
    });

    return res.status(201).json({
      user: publicUser(user),
      ...challengeState(challenge),
      next: 'email-otp',
    });
  } catch (err) {
    console.error(err);
    return jsonError(res, 500, 'Unable to create account. Please try again.');
  }
});

function requireResendReady(challenge) {
  if (!challenge || challenge.consumed) {
    return { error: 'Please request a new code.', status: 400 };
  }
  if (Date.now() < challenge.resendAt) {
    return {
      error: 'Please wait before requesting a new code.',
      status: 429,
      resendAt: challenge.resendAt,
    };
  }
  return null;
}

app.post('/api/send-email-otp', (req, res) => {
  const { challengeId, userId } = req.body || {};
  const existing = challengeId ? getChallenge(challengeId) : null;
  const user = getUser(existing?.userId || userId);
  if (!user) return jsonError(res, 404, 'Account not found.');

  if (existing) {
    const wait = requireResendReady(existing);
    if (wait && Date.now() < existing.expiresAt && !existing.consumed && existing.attempts < existing.maxAttempts) {
      // Allow resend after cooldown even if not expired
    }
    if (existing && Date.now() < existing.resendAt && !existing.consumed) {
      return jsonError(res, 429, 'Please wait before requesting a new code.', {
        resendAt: existing.resendAt,
        expiresAt: existing.expiresAt,
      });
    }
    if (existing) existing.consumed = true;
  }

  const challenge = createChallenge({
    userId: user.id,
    channel: 'email',
    purpose: existing?.purpose || 'register-email',
    destination: user.email,
  });
  return res.json({ user: publicUser(user), ...challengeState(challenge) });
});

app.post('/api/verify-email-otp', (req, res) => {
  const { challengeId, otp } = req.body || {};
  const result = verifyChallenge(challengeId, otp);
  if (!result.ok) {
    return res.status(400).json({
      error: result.error,
      status: result.status,
      attemptsLeft: result.attemptsLeft,
      ...challengeState(result.challenge),
    });
  }
  const user = getUser(result.challenge.userId);
  if (!user) return jsonError(res, 404, 'Account not found.');
  user.emailVerified = true;
  saveUser(user);

  invalidateUserChallenges(user.id, 'register-sms');
  const sms = createChallenge({
    userId: user.id,
    channel: 'sms',
    purpose: 'register-sms',
    destination: user.phone,
  });
  return res.json({
    user: publicUser(user),
    ...challengeState(sms),
    next: 'sms-otp',
  });
});

app.post('/api/send-sms-otp', (req, res) => {
  const { challengeId, userId, phone } = req.body || {};
  const existing = challengeId ? getChallenge(challengeId) : null;
  const user = getUser(existing?.userId || userId);
  if (!user) return jsonError(res, 404, 'Account not found.');

  if (phone) {
    const phoneNorm = normalizePhone(phone);
    if (!isValidPhone(phoneNorm)) {
      return jsonError(res, 400, 'Please enter a valid mobile number.');
    }
    user.phone = phoneNorm;
    saveUser(user);
  }

  if (existing && Date.now() < existing.resendAt && !existing.consumed && !phone) {
    return jsonError(res, 429, 'Please wait before requesting a new code.', {
      resendAt: existing.resendAt,
      expiresAt: existing.expiresAt,
    });
  }
  if (existing) existing.consumed = true;

  const challenge = createChallenge({
    userId: user.id,
    channel: 'sms',
    purpose: 'register-sms',
    destination: user.phone,
  });
  return res.json({ user: publicUser(user), ...challengeState(challenge) });
});

app.post('/api/verify-sms-otp', (req, res) => {
  const { challengeId, otp } = req.body || {};
  const result = verifyChallenge(challengeId, otp);
  if (!result.ok) {
    return res.status(400).json({
      error: result.error,
      status: result.status,
      attemptsLeft: result.attemptsLeft,
      ...challengeState(result.challenge),
    });
  }
  const user = getUser(result.challenge.userId);
  if (!user) return jsonError(res, 404, 'Account not found.');
  user.phoneVerified = true;
  saveUser(user);
  return res.json({
    user: publicUser(user),
    next: 'mfa-setup',
  });
});

app.post('/api/update-phone', (req, res) => {
  const { userId, phone } = req.body || {};
  const user = getUser(userId);
  if (!user) return jsonError(res, 404, 'Account not found.');
  const phoneNorm = normalizePhone(phone);
  if (!isValidPhone(phoneNorm)) {
    return jsonError(res, 400, 'Please enter a valid mobile number.');
  }
  user.phone = phoneNorm;
  user.phoneVerified = false;
  saveUser(user);
  invalidateUserChallenges(user.id, 'register-sms');
  const challenge = createChallenge({
    userId: user.id,
    channel: 'sms',
    purpose: 'register-sms',
    destination: user.phone,
  });
  return res.json({ user: publicUser(user), ...challengeState(challenge), next: 'sms-otp' });
});

app.post('/api/mfa/setup', async (req, res) => {
  try {
    const { userId, method } = req.body || {};
    const user = getUser(userId);
    if (!user) return jsonError(res, 404, 'Account not found.');
    if (!user.emailVerified || !user.phoneVerified) {
      return jsonError(res, 400, 'Verify email and mobile before enabling MFA.');
    }
    const chosen = String(method || 'authenticator');
    if (!['authenticator', 'sms', 'email'].includes(chosen)) {
      return jsonError(res, 400, 'Choose a valid MFA method.');
    }

    if (chosen === 'authenticator') {
      const setup = await setupAuthenticator(user.email);
      user.totpSecret = setup.secret;
      user.mfaMethod = 'authenticator';
      saveUser(user);
      return res.json({
        user: publicUser(user),
        method: 'authenticator',
        qrDataUrl: setup.qrDataUrl,
        setupKey: setup.secret,
        next: 'mfa-qr',
      });
    }

    const channel = chosen === 'sms' ? 'sms' : 'email';
    const destination = channel === 'sms' ? user.phone : user.email;
    invalidateUserChallenges(user.id, 'register-mfa');
    const challenge = createChallenge({
      userId: user.id,
      channel,
      purpose: 'register-mfa',
      destination,
    });
    user.mfaMethod = chosen;
    saveUser(user);
    return res.json({
      user: publicUser(user),
      method: chosen,
      ...challengeState(challenge),
      next: 'mfa-verify',
    });
  } catch (err) {
    console.error(err);
    return jsonError(res, 500, 'Unable to start MFA setup.');
  }
});

app.post('/api/mfa/verify', (req, res) => {
  const { userId, otp, challengeId, method } = req.body || {};
  const user = getUser(userId);
  if (!user) return jsonError(res, 404, 'Account not found.');

  const chosen = method || user.mfaMethod || 'authenticator';
  if (chosen === 'authenticator') {
    if (!verifyTotp(user.totpSecret, otp)) {
      return jsonError(res, 400, 'Invalid code. Please try again.', { status: 'invalid' });
    }
  } else {
    const result = verifyChallenge(challengeId, otp);
    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
        status: result.status,
        attemptsLeft: result.attemptsLeft,
        ...challengeState(result.challenge),
      });
    }
  }

  user.mfaEnabled = true;
  user.mfaMethod = chosen;
  user.registrationComplete = true;
  saveUser(user);
  return res.json({
    user: publicUser(user),
    next: 'register-success',
  });
});

app.post('/api/login', async (req, res) => {
  const { identifier, password, rememberMe } = req.body || {};
  if (!identifier || !password) {
    return jsonError(res, 400, 'Email/username and password are required.');
  }
  const user = findUserByLogin(identifier);
  if (!user) {
    return jsonError(res, 401, 'Invalid email or password. Please try again.', {
      status: 'invalid_credentials',
    });
  }
  if (user.lockedUntil && Date.now() < user.lockedUntil) {
    const minutes = Math.ceil((user.lockedUntil - Date.now()) / 60000);
    return jsonError(res, 423, `Account temporarily locked. Try again in ${minutes} minute(s).`, {
      status: 'locked',
      lockedUntil: user.lockedUntil,
    });
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    user.failedAttempts = (user.failedAttempts || 0) + 1;
    if (user.failedAttempts >= LOCKOUT_THRESHOLD) {
      user.lockedUntil = Date.now() + LOCKOUT_MS;
      user.failedAttempts = 0;
      saveUser(user);
      return jsonError(res, 423, 'Too many failed attempts. Account locked for 15 minutes.', {
        status: 'locked',
        lockedUntil: user.lockedUntil,
      });
    }
    saveUser(user);
    return jsonError(res, 401, 'Invalid email or password. Please try again.', {
      status: 'invalid_credentials',
    });
  }

  if (!user.registrationComplete) {
    return jsonError(res, 403, 'Please complete registration before logging in.', {
      status: 'incomplete',
      user: publicUser(user),
    });
  }

  user.failedAttempts = 0;
  user.lockedUntil = 0;
  saveUser(user);

  const loginId = crypto.randomUUID();
  store.pendingLogins.set(loginId, {
    id: loginId,
    userId: user.id,
    rememberMe: Boolean(rememberMe),
    createdAt: Date.now(),
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  return res.json({
    mfaRequired: true,
    loginId,
    method: user.mfaMethod || 'email',
    methods: ['email', 'sms', 'authenticator'],
    user: publicUser(user),
    next: 'login-method',
  });
});

app.post('/api/send-login-otp', (req, res) => {
  const { loginId, method } = req.body || {};
  const pending = store.pendingLogins.get(loginId);
  if (!pending || Date.now() > pending.expiresAt) {
    return jsonError(res, 400, 'Login session expired. Please sign in again.');
  }
  const user = getUser(pending.userId);
  if (!user) return jsonError(res, 404, 'Account not found.');

  const chosen = String(method || user.mfaMethod || 'email');
  if (!['email', 'sms', 'authenticator'].includes(chosen)) {
    return jsonError(res, 400, 'Choose a valid verification method.');
  }
  pending.method = chosen;

  if (chosen === 'authenticator') {
    return res.json({
      mfaRequired: true,
      loginId,
      method: 'authenticator',
      user: publicUser(user),
      next: 'login-otp',
    });
  }

  if (pending.challengeId) {
    const existing = getChallenge(pending.challengeId);
    if (existing && Date.now() < existing.resendAt && !existing.consumed) {
      return jsonError(res, 429, 'Please wait before requesting a new code.', {
        resendAt: existing.resendAt,
        expiresAt: existing.expiresAt,
        loginId,
        method: chosen,
      });
    }
    if (existing) existing.consumed = true;
  }

  const channel = chosen === 'sms' ? 'sms' : 'email';
  const challenge = createChallenge({
    userId: user.id,
    channel,
    purpose: 'login',
    destination: channel === 'sms' ? user.phone : user.email,
  });
  pending.challengeId = challenge.id;
  return res.json({
    mfaRequired: true,
    loginId,
    method: chosen,
    user: publicUser(user),
    ...challengeState(challenge),
    next: 'login-otp',
  });
});

app.post('/api/verify-login-otp', (req, res) => {
  const { loginId, otp, challengeId } = req.body || {};
  const pending = store.pendingLogins.get(loginId);
  if (!pending || Date.now() > pending.expiresAt) {
    return jsonError(res, 400, 'Login session expired. Please sign in again.');
  }
  const user = getUser(pending.userId);
  if (!user) return jsonError(res, 404, 'Account not found.');

  const method = pending.method || 'email';
  if (method === 'authenticator') {
    if (!verifyTotp(user.totpSecret, otp)) {
      return jsonError(res, 400, 'Incorrect code. Please try again.', { status: 'invalid' });
    }
  } else {
    const result = verifyChallenge(challengeId || pending.challengeId, otp);
    if (!result.ok) {
      return res.status(400).json({
        error: result.error,
        status: result.status,
        attemptsLeft: result.attemptsLeft,
        loginId,
        method,
        ...challengeState(result.challenge),
      });
    }
  }

  store.pendingLogins.delete(loginId);
  const session = createSession(user.id, pending.rememberMe);
  setSessionCookie(res, session);
  return res.json({
    user: publicUser(user),
    next: 'dashboard',
  });
});

app.get('/api/me', requireAuth, (req, res) => {
  const user = getUser(req.userId);
  if (!user) return jsonError(res, 401, 'Not authenticated.');
  return res.json({ user: publicUser(user) });
});

app.post('/api/logout', (req, res) => {
  const sid = req.cookies?.[COOKIE];
  destroySession(sid);
  clearSessionCookie(res);
  return res.json({ ok: true });
});

app.post('/api/token', requireAuth, (req, res) => {
  const user = getUser(req.userId);
  if (!user) return jsonError(res, 401, 'Not authenticated.');
  const token = issueToken(user);
  return res.json({ token, tokenType: 'Bearer', expiresIn: 900 });
});

app.get('/api/protected', requireJwt, (req, res) => {
  return res.json({
    ok: true,
    message: 'JWT validated. Access granted to protected resource.',
    claims: req.jwt,
  });
});

app.post('/api/forgot', (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const user = store.usersByEmail.get(email);
  if (!user) {
    return jsonError(res, 404, 'No account found with that email.');
  }
  invalidateUserChallenges(user.id, 'forgot');
  const challenge = createChallenge({
    userId: user.id,
    channel: 'email',
    purpose: 'forgot',
    destination: user.email,
  });
  return res.json({ ...challengeState(challenge), email: user.email, next: 'forgot-otp' });
});

app.post('/api/forgot/verify', (req, res) => {
  const { challengeId, otp } = req.body || {};
  const result = verifyChallenge(challengeId, otp);
  if (!result.ok) {
    return res.status(400).json({
      error: result.error,
      status: result.status,
      attemptsLeft: result.attemptsLeft,
      ...challengeState(result.challenge),
    });
  }
  const resetId = crypto.randomUUID();
  store.pendingLogins.set(resetId, {
    id: resetId,
    userId: result.challenge.userId,
    purpose: 'reset',
    createdAt: Date.now(),
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  return res.json({ resetId, next: 'forgot-reset' });
});

app.post('/api/forgot/reset', async (req, res) => {
  const { resetId, password } = req.body || {};
  const pending = store.pendingLogins.get(resetId);
  if (!pending || pending.purpose !== 'reset' || Date.now() > pending.expiresAt) {
    return jsonError(res, 400, 'Reset session expired. Please try again.');
  }
  if (!isStrongEnough(password) || passwordStrength(password) === 'weak') {
    return jsonError(res, 400, 'Password is not strong enough.');
  }
  const user = getUser(pending.userId);
  if (!user) return jsonError(res, 404, 'Account not found.');
  user.passwordHash = await bcrypt.hash(password, 10);
  user.failedAttempts = 0;
  user.lockedUntil = 0;
  saveUser(user);
  store.pendingLogins.delete(resetId);
  return res.json({ ok: true, next: 'login' });
});

app.get('/api/debug/otp', (req, res) => {
  const { challengeId, email } = req.query;
  if (challengeId) {
    const row = store.debugOtps.get(challengeId);
    if (!row) return jsonError(res, 404, 'No OTP found for this challenge.');
    return res.json({ challengeId, ...row });
  }
  if (email) {
    const matches = [];
    for (const [id, row] of store.debugOtps) {
      if (normalizeEmail(row.to) === normalizeEmail(email) || row.to === email) {
        matches.push({ challengeId: id, ...row });
      }
    }
    return res.json({ otps: matches });
  }
  const latest = [...store.debugOtps.entries()].slice(-5).map(([id, row]) => ({
    challengeId: id,
    ...row,
  }));
  return res.json({ otps: latest });
});

app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`SecureID running at http://localhost:${PORT}`);
  });
}

module.exports = app;
