'use strict';

const { authenticator } = require('otplib');

async function req(base, path, opts = {}) {
  const res = await fetch(base + path, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { res, data, cookies: res.headers.get('set-cookie') };
}

(async () => {
  const base = process.env.BASE || 'http://localhost:3000';
  const email = `priya.${Date.now()}@email.com`;
  const password = 'Priya@123';

  let r = await req(base, '/api/register', {
    method: 'POST',
    body: {
      name: 'Priya Sharma',
      email,
      phone: '9876543210',
      password,
      acceptedTerms: true,
    },
  });
  if (r.res.status !== 201) throw new Error('register failed ' + JSON.stringify(r.data));
  const userId = r.data.user.id;
  let challengeId = r.data.challengeId;

  let otp = (await req(base, `/api/debug/otp?challengeId=${challengeId}`)).data.otp;
  r = await req(base, '/api/verify-email-otp', { method: 'POST', body: { challengeId, otp } });
  if (!r.data.next) throw new Error('email otp failed ' + JSON.stringify(r.data));
  challengeId = r.data.challengeId;

  otp = (await req(base, `/api/debug/otp?challengeId=${challengeId}`)).data.otp;
  r = await req(base, '/api/verify-sms-otp', { method: 'POST', body: { challengeId, otp } });
  if (r.data.next !== 'mfa-setup') throw new Error('sms otp failed ' + JSON.stringify(r.data));

  r = await req(base, '/api/mfa/setup', { method: 'POST', body: { userId, method: 'authenticator' } });
  const secret = r.data.setupKey;
  const token = authenticator.generate(secret);
  r = await req(base, '/api/mfa/verify', { method: 'POST', body: { userId, otp: token, method: 'authenticator' } });
  if (r.data.next !== 'register-success') throw new Error('mfa failed ' + JSON.stringify(r.data));

  r = await req(base, '/api/login', { method: 'POST', body: { identifier: email, password, rememberMe: true } });
  if (!r.data.mfaRequired) throw new Error('login failed ' + JSON.stringify(r.data));
  const loginId = r.data.loginId;

  r = await req(base, '/api/send-login-otp', { method: 'POST', body: { loginId, method: 'email' } });
  challengeId = r.data.challengeId;
  otp = (await req(base, `/api/debug/otp?challengeId=${challengeId}`)).data.otp;
  r = await req(base, '/api/verify-login-otp', { method: 'POST', body: { loginId, otp, challengeId } });
  if (r.data.next !== 'dashboard') throw new Error('login otp failed ' + JSON.stringify(r.data));
  const cookie = (r.cookies || '').split(';')[0];
  if (!cookie.startsWith('sid=')) throw new Error('missing session cookie');

  r = await req(base, '/api/me', { headers: { Cookie: cookie } });
  if (r.data.user.email !== email) throw new Error('me failed');

  r = await req(base, '/api/token', { method: 'POST', headers: { Cookie: cookie } });
  const jwt = r.data.token;
  r = await req(base, '/api/protected', { headers: { Authorization: `Bearer ${jwt}` } });
  if (!r.data.ok) throw new Error('protected failed');

  r = await req(base, '/api/logout', { method: 'POST', headers: { Cookie: cookie } });
  r = await req(base, '/api/me', { headers: { Cookie: cookie } });
  if (r.res.status !== 401) throw new Error('logout did not invalidate session');

  console.log('E2E OK');
})().catch((err) => {
  console.error('E2E FAIL', err);
  process.exit(1);
});
