'use strict';

const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { saveChallenge, getChallenge } = require('./store');

const OTP_TTL_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 3;

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp)).digest('hex');
}

function createChallenge({ userId, channel, purpose, destination }) {
  const otp = generateOtp();
  const challenge = {
    challengeId: uuidv4(),
    userId,
    channel,
    purpose,
    otpHash: hashOtp(otp),
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
    maxAttempts: MAX_ATTEMPTS,
    used: false,
  };

  saveChallenge(challenge);

  const label = channel === 'email' ? 'SIMULATED EMAIL' : 'SIMULATED SMS';
  console.log(`\n[${label}]\nTo: ${destination}\nOTP: ${otp}\nExpires in: ${OTP_TTL_MS / 1000}s\n`);

  return {
    challengeId: challenge.challengeId,
    expiresIn: OTP_TTL_MS / 1000,
    maxAttempts: MAX_ATTEMPTS,
  };
}

/**
 * @returns {{ ok: true, challenge: object } | { ok: false, error: string, attemptsLeft?: number, expired?: boolean, maxAttempts?: boolean }}
 */
function verifyChallenge(challengeId, otp) {
  const challenge = getChallenge(challengeId);
  if (!challenge) {
    return { ok: false, error: 'Challenge not found.' };
  }
  if (challenge.used) {
    return { ok: false, error: 'This code has already been used.' };
  }
  if (Date.now() > challenge.expiresAt) {
    return { ok: false, error: 'Code expired', expired: true };
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    return { ok: false, error: 'Maximum attempts reached.', maxAttempts: true, attemptsLeft: 0 };
  }

  challenge.attempts += 1;

  if (hashOtp(otp) !== challenge.otpHash) {
    const attemptsLeft = challenge.maxAttempts - challenge.attempts;
    if (attemptsLeft <= 0) {
      return { ok: false, error: 'Maximum attempts reached.', maxAttempts: true, attemptsLeft: 0 };
    }
    return {
      ok: false,
      error: 'Incorrect code. Please try again.',
      attemptsLeft,
    };
  }

  challenge.used = true;
  return { ok: true, challenge };
}

module.exports = {
  OTP_TTL_MS,
  MAX_ATTEMPTS,
  createChallenge,
  verifyChallenge,
  hashOtp,
};
