'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const {
  saveUser,
  getUserById,
  getUserByEmail,
  getUserByUsername,
  findUserByLogin,
  getChallenge,
} = require('../store');
const { createChallenge, verifyChallenge } = require('../otp');
const {
  createSession,
  setSessionCookie,
  requireAuth,
  destroySession,
} = require('../session');
const { issueToken, requireJwt } = require('../jwt');

const router = express.Router();

const LOCKOUT_THRESHOLD = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const pendingLogin = new Map();

function publicUser(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    phone: user.phone,
    mfaEnabled: user.mfaEnabled,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
  };
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone) {
  return /^\+?[0-9]{10,15}$/.test(String(phone).replace(/[\s-]/g, ''));
}

function isValidPassword(password) {
  return typeof password === 'string' && password.length >= 8;
}

// POST /api/register
router.post('/register', async (req, res) => {
  try {
    const { username, email, phone, password } = req.body || {};

    if (!username || !email || !phone || !password) {
      return res.status(400).json({ error: 'Username, email, phone, and password are required.' });
    }
    if (String(username).trim().length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }
    if (!isValidPassword(password)) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }
    if (getUserByEmail(email)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    if (getUserByUsername(username)) {
      return res.status(409).json({ error: 'This username is already taken.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = saveUser({
      id: uuidv4(),
      username: String(username).trim(),
      email: String(email).trim().toLowerCase(),
      phone: String(phone).replace(/[\s-]/g, ''),
      passwordHash,
      mfaEnabled: false,
      emailVerified: false,
      phoneVerified: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: Date.now(),
    });

    const challenge = createChallenge({
      userId: user.id,
      channel: 'email',
      purpose: 'register-email',
      destination: user.email,
    });

    return res.status(201).json({
      message: 'Registration started. Verify your email with the OTP.',
      userId: user.id,
      challengeId: challenge.challengeId,
      expiresIn: challenge.expiresIn,
      next: 'email-otp',
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Registration failed.' });
  }
});

// POST /api/send-email-otp
router.post('/send-email-otp', (req, res) => {
  const { userId, challengeId } = req.body || {};
  let user = userId ? getUserById(userId) : null;

  if (!user && challengeId) {
    const existing = getChallenge(challengeId);
    if (existing) user = getUserById(existing.userId);
  }

  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const challenge = createChallenge({
    userId: user.id,
    channel: 'email',
    purpose: 'register-email',
    destination: user.email,
  });

  return res.json({
    message: 'Email OTP sent.',
    challengeId: challenge.challengeId,
    expiresIn: challenge.expiresIn,
  });
});

// POST /api/verify-email-otp
router.post('/verify-email-otp', (req, res) => {
  const { challengeId, otp } = req.body || {};
  if (!challengeId || !otp) {
    return res.status(400).json({ error: 'challengeId and otp are required.' });
  }

  const result = verifyChallenge(challengeId, String(otp).trim());
  if (!result.ok) {
    const status = result.expired || result.maxAttempts ? 400 : 401;
    return res.status(status).json({
      error: result.error,
      expired: Boolean(result.expired),
      maxAttempts: Boolean(result.maxAttempts),
      attemptsLeft: result.attemptsLeft,
    });
  }

  if (result.challenge.purpose !== 'register-email' && result.challenge.channel !== 'email') {
    return res.status(400).json({ error: 'Invalid challenge for email verification.' });
  }

  const user = getUserById(result.challenge.userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  user.emailVerified = true;

  const smsChallenge = createChallenge({
    userId: user.id,
    channel: 'sms',
    purpose: 'register-sms',
    destination: user.phone,
  });

  return res.json({
    message: 'Email verified. SMS OTP sent.',
    next: 'sms-otp',
    challengeId: smsChallenge.challengeId,
    expiresIn: smsChallenge.expiresIn,
  });
});

// POST /api/send-sms-otp
router.post('/send-sms-otp', (req, res) => {
  const { userId, challengeId } = req.body || {};
  let user = userId ? getUserById(userId) : null;

  if (!user && challengeId) {
    const existing = getChallenge(challengeId);
    if (existing) user = getUserById(existing.userId);
  }

  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }
  if (!user.emailVerified) {
    return res.status(400).json({ error: 'Verify email before SMS OTP.' });
  }

  const challenge = createChallenge({
    userId: user.id,
    channel: 'sms',
    purpose: 'register-sms',
    destination: user.phone,
  });

  return res.json({
    message: 'SMS OTP sent.',
    challengeId: challenge.challengeId,
    expiresIn: challenge.expiresIn,
  });
});

// POST /api/verify-sms-otp
router.post('/verify-sms-otp', (req, res) => {
  const { challengeId, otp } = req.body || {};
  if (!challengeId || !otp) {
    return res.status(400).json({ error: 'challengeId and otp are required.' });
  }

  const result = verifyChallenge(challengeId, String(otp).trim());
  if (!result.ok) {
    const status = result.expired || result.maxAttempts ? 400 : 401;
    return res.status(status).json({
      error: result.error,
      expired: Boolean(result.expired),
      maxAttempts: Boolean(result.maxAttempts),
      attemptsLeft: result.attemptsLeft,
    });
  }

  const user = getUserById(result.challenge.userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  user.phoneVerified = true;
  user.mfaEnabled = true;

  return res.json({
    message: 'SMS verified. MFA enabled. Registration complete.',
    next: 'registration-success',
    user: publicUser(user),
  });
});

// POST /api/login
router.post('/login', async (req, res) => {
  try {
    const { identifier, email, username, password, rememberMe, mfaMethod } = req.body || {};
    const loginId = identifier || email || username;

    if (!loginId || !password) {
      return res.status(400).json({ error: 'Email/username and password are required.' });
    }

    const user = findUserByLogin(loginId);
    if (!user) {
      return res.status(401).json({
        error: 'Email or password. Please try again.',
        invalidCredentials: true,
      });
    }

    if (user.lockedUntil && Date.now() < user.lockedUntil) {
      const minutes = Math.ceil((user.lockedUntil - Date.now()) / 60000);
      return res.status(423).json({
        error: `Account temporarily locked. Try again in ${minutes} minute(s).`,
        locked: true,
      });
    }

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= LOCKOUT_THRESHOLD) {
        user.lockedUntil = Date.now() + LOCKOUT_MS;
        user.failedLoginAttempts = 0;
        return res.status(423).json({
          error: 'Too many failed attempts. Account locked for 15 minutes.',
          locked: true,
        });
      }
      return res.status(401).json({
        error: 'Email or password. Please try again.',
        invalidCredentials: true,
        attemptsLeft: LOCKOUT_THRESHOLD - user.failedLoginAttempts,
      });
    }

    user.failedLoginAttempts = 0;
    user.lockedUntil = null;

    if (!user.mfaEnabled) {
      return res.status(403).json({
        error: 'MFA is not enabled. Complete registration first.',
      });
    }

    // If method not chosen yet, ask frontend to pick
    if (!mfaMethod) {
      const pendingId = uuidv4();
      pendingLogin.set(pendingId, {
        userId: user.id,
        rememberMe: Boolean(rememberMe),
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
      return res.json({
        mfaRequired: true,
        chooseMethod: true,
        pendingId,
        methods: ['email', 'sms'],
      });
    }

    if (!['email', 'sms'].includes(mfaMethod)) {
      return res.status(400).json({ error: 'Invalid MFA method.' });
    }

    const destination = mfaMethod === 'email' ? user.email : user.phone;
    const challenge = createChallenge({
      userId: user.id,
      channel: mfaMethod,
      purpose: 'login',
      destination,
    });

    pendingLogin.set(challenge.challengeId, {
      userId: user.id,
      rememberMe: Boolean(rememberMe),
      expiresAt: Date.now() + 5 * 60 * 1000,
    });

    return res.json({
      mfaRequired: true,
      method: mfaMethod,
      challengeId: challenge.challengeId,
      expiresIn: challenge.expiresIn,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Login failed.' });
  }
});

// POST /api/login/select-mfa — start OTP after method choice
router.post('/login/select-mfa', (req, res) => {
  const { pendingId, method, rememberMe } = req.body || {};
  if (!pendingId || !method) {
    return res.status(400).json({ error: 'pendingId and method are required.' });
  }
  if (!['email', 'sms'].includes(method)) {
    return res.status(400).json({ error: 'Invalid MFA method.' });
  }

  const pending = pendingLogin.get(pendingId);
  if (!pending || Date.now() > pending.expiresAt) {
    pendingLogin.delete(pendingId);
    return res.status(400).json({ error: 'Login session expired. Please sign in again.' });
  }

  const user = getUserById(pending.userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  pendingLogin.delete(pendingId);

  const destination = method === 'email' ? user.email : user.phone;
  const challenge = createChallenge({
    userId: user.id,
    channel: method,
    purpose: 'login',
    destination,
  });

  pendingLogin.set(challenge.challengeId, {
    userId: user.id,
    rememberMe: rememberMe !== undefined ? Boolean(rememberMe) : pending.rememberMe,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  return res.json({
    mfaRequired: true,
    method,
    challengeId: challenge.challengeId,
    expiresIn: challenge.expiresIn,
  });
});

// POST /api/verify-login-otp
router.post('/verify-login-otp', (req, res) => {
  const { challengeId, otp } = req.body || {};
  if (!challengeId || !otp) {
    return res.status(400).json({ error: 'challengeId and otp are required.' });
  }

  const result = verifyChallenge(challengeId, String(otp).trim());
  if (!result.ok) {
    const status = result.expired || result.maxAttempts ? 400 : 401;
    return res.status(status).json({
      error: result.error,
      expired: Boolean(result.expired),
      maxAttempts: Boolean(result.maxAttempts),
      attemptsLeft: result.attemptsLeft,
    });
  }

  if (result.challenge.purpose !== 'login') {
    return res.status(400).json({ error: 'Invalid login challenge.' });
  }

  const pending = pendingLogin.get(challengeId);
  const user = getUserById(result.challenge.userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const rememberMe = pending ? pending.rememberMe : false;
  pendingLogin.delete(challengeId);

  const session = createSession(user.id, rememberMe);
  setSessionCookie(res, session);

  return res.json({
    message: 'Login successful.',
    user: publicUser(user),
    next: 'dashboard',
  });
});

// Resend login OTP
router.post('/send-login-otp', (req, res) => {
  const { challengeId, method } = req.body || {};
  const old = challengeId ? getChallenge(challengeId) : null;
  const pending = challengeId ? pendingLogin.get(challengeId) : null;

  if (!old || !pending) {
    return res.status(400).json({ error: 'Cannot resend. Please sign in again.' });
  }

  const user = getUserById(old.userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const channel = method || old.channel;
  const destination = channel === 'email' ? user.email : user.phone;
  const challenge = createChallenge({
    userId: user.id,
    channel,
    purpose: 'login',
    destination,
  });

  pendingLogin.delete(challengeId);
  pendingLogin.set(challenge.challengeId, {
    userId: user.id,
    rememberMe: pending.rememberMe,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  return res.json({
    message: 'OTP resent.',
    challengeId: challenge.challengeId,
    method: channel,
    expiresIn: challenge.expiresIn,
  });
});

// GET /api/me
router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: publicUser(req.user) });
});

// POST /api/logout
router.post('/logout', (req, res) => {
  destroySession(req, res);
  return res.json({ message: 'Logged out.' });
});

// POST /api/token — issue JWT for authenticated session
router.post('/token', requireAuth, (req, res) => {
  const token = issueToken(req.user);
  return res.json({
    accessToken: token,
    tokenType: 'Bearer',
    expiresIn: 900,
  });
});

// GET /api/protected — JWT-protected resource
router.get('/protected', requireJwt, (req, res) => {
  const user = getUserById(req.jwt.sub);
  return res.json({
    message: 'JWT validated. Access granted to protected resource.',
    subject: req.jwt.sub,
    email: req.jwt.email,
    username: req.jwt.username,
    user: user ? publicUser(user) : null,
  });
});

module.exports = router;
