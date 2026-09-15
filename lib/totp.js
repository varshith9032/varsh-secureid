'use strict';

const { authenticator } = require('otplib');
const QRCode = require('qrcode');

authenticator.options = { window: 1, digits: 6 };

async function setupAuthenticator(email) {
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(email, 'SecureID', secret);
  const qrDataUrl = await QRCode.toDataURL(otpauth, {
    margin: 1,
    width: 220,
    color: { dark: '#101828', light: '#ffffff' },
  });
  return { secret, otpauth, qrDataUrl };
}

function verifyTotp(secret, token) {
  const code = String(token || '').replace(/\D/g, '');
  if (!secret || code.length !== 6) return false;
  return authenticator.verify({ token: code, secret });
}

module.exports = { setupAuthenticator, verifyTotp };
