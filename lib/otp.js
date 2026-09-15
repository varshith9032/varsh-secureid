'use strict';

const crypto = require('crypto');
const store = require('./store');

const OTP_TTL_MS = 3 * 60 * 1000;
const RESEND_MS = 25 * 1000;
const MAX_ATTEMPTS = 3;

function generateOtp() {
  return String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
}

function hashOtp(otp, salt) {
  return crypto.createHash('sha256').update(`${otp}:${salt}`).digest('hex');
}

function createChallenge({ userId, channel, purpose, destination }) {
  const otp = generateOtp();
  const salt = crypto.randomBytes(16).toString('hex');
  const now = Date.now();
  const challenge = {
    id: crypto.randomUUID(),
    userId,
    channel,
    purpose,
    destination,
    otpHash: hashOtp(otp, salt),
    salt,
    expiresAt: now + OTP_TTL_MS,
    resendAt: now + RESEND_MS,
    attempts: 0,
    maxAttempts: MAX_ATTEMPTS,
    consumed: false,
  };
  store.challenges.set(challenge.id, challenge);
  store.debugOtps.set(challenge.id, {
    otp,
    channel,
    to: destination,
    purpose,
    createdAt: now,
  });

  const label = channel === 'sms' ? 'SMS' : 'EMAIL';
  console.log(`\n[SIMULATED ${label}]\nTo: ${destination}\nOTP: ${otp}\n`);

  return challenge;
}

function getChallenge(id) {
  return store.challenges.get(id) || null;
}

function invalidateUserChallenges(userId, purpose) {
  for (const [id, ch] of store.challenges) {
    if (ch.userId === userId && (!purpose || ch.purpose === purpose) && !ch.consumed) {
      ch.consumed = true;
    }
  }
}

function verifyChallenge(challengeId, otp) {
  const challenge = getChallenge(challengeId);
  if (!challenge) {
    return { ok: false, status: 'invalid', error: 'Verification session not found. Please request a new code.' };
  }
  if (challenge.consumed) {
    return { ok: false, status: 'invalid', error: 'This code has already been used. Please request a new code.' };
  }
  if (Date.now() > challenge.expiresAt) {
    return {
      ok: false,
      status: 'expired',
      error: 'This code has expired.',
      challenge,
    };
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    return {
      ok: false,
      status: 'max_attempts',
      error: 'Maximum attempts reached. Please request a new code.',
      challenge,
    };
  }

  challenge.attempts += 1;
  const incoming = String(otp || '').replace(/\D/g, '');
  const expected = challenge.otpHash;
  const actual = hashOtp(incoming, challenge.salt);

  const match =
    incoming.length === 6 &&
    actual.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(actual), Buffer.from(expected));

  if (!match) {
    const attemptsLeft = challenge.maxAttempts - challenge.attempts;
    if (attemptsLeft <= 0) {
      return {
        ok: false,
        status: 'max_attempts',
        error: 'Maximum attempts reached. Please request a new code.',
        challenge,
        attemptsLeft: 0,
      };
    }
    return {
      ok: false,
      status: 'invalid',
      error: 'Incorrect code. Please try again.',
      challenge,
      attemptsLeft,
    };
  }

  challenge.consumed = true;
  store.debugOtps.delete(challenge.id);
  return { ok: true, challenge };
}

function publicChallenge(challenge, extra = {}) {
  return {
    challengeId: challenge.id,
    channel: challenge.channel,
    expiresAt: challenge.expiresAt,
    resendAt: challenge.resendAt,
    attempts: challenge.attempts,
    maxAttempts: challenge.maxAttempts,
    ...extra,
  };
}

module.exports = {
  OTP_TTL_MS,
  RESEND_MS,
  MAX_ATTEMPTS,
  generateOtp,
  createChallenge,
  getChallenge,
  verifyChallenge,
  invalidateUserChallenges,
  publicChallenge,
};
