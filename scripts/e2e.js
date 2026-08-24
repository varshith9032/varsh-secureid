'use strict';

const http = require('http');
const app = require('../server/index');

const otps = [];
const originalLog = console.log;
console.log = (...args) => {
  const text = args.map(String).join(' ');
  const match = text.match(/OTP:\s*(\d{6})/);
  if (match) otps.push(match[1]);
  originalLog(...args);
};

function lastOtp() {
  if (!otps.length) throw new Error('No OTP captured');
  return otps[otps.length - 1];
}

async function request(server, method, path, body, cookie) {
  const port = server.address().port;
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.getSetCookie?.() || [];
  let nextCookie = cookie || '';
  if (setCookie.length) {
    nextCookie = setCookie.map((c) => c.split(';')[0]).join('; ');
  }
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data, cookie: nextCookie };
}

async function run() {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));

  try {
    let cookie = '';

    let r = await request(server, 'POST', '/api/register', {
      username: 'e2euser',
      email: 'e2e@example.com',
      phone: '+919900112233',
      password: 'password123',
    });
    if (r.status !== 201) throw new Error('register failed: ' + JSON.stringify(r.data));
    const emailChallenge = r.data.challengeId;
    const emailOtp = lastOtp();

    r = await request(server, 'POST', '/api/verify-email-otp', {
      challengeId: emailChallenge,
      otp: emailOtp,
    });
    if (r.status !== 200) throw new Error('verify email failed: ' + JSON.stringify(r.data));
    const smsChallenge = r.data.challengeId;
    const smsOtp = lastOtp();

    r = await request(server, 'POST', '/api/verify-sms-otp', {
      challengeId: smsChallenge,
      otp: smsOtp,
    });
    if (r.status !== 200 || !r.data.user?.mfaEnabled) {
      throw new Error('verify sms failed: ' + JSON.stringify(r.data));
    }

    r = await request(server, 'POST', '/api/login', {
      identifier: 'e2e@example.com',
      password: 'password123',
      rememberMe: true,
    });
    if (!r.data.chooseMethod) throw new Error('expected chooseMethod: ' + JSON.stringify(r.data));

    r = await request(server, 'POST', '/api/login/select-mfa', {
      pendingId: r.data.pendingId,
      method: 'email',
      rememberMe: true,
    });
    if (!r.data.challengeId) throw new Error('select-mfa failed: ' + JSON.stringify(r.data));
    const loginChallenge = r.data.challengeId;
    const loginOtp = lastOtp();

    r = await request(
      server,
      'POST',
      '/api/verify-login-otp',
      { challengeId: loginChallenge, otp: loginOtp },
      cookie
    );
    if (r.status !== 200) throw new Error('verify login failed: ' + JSON.stringify(r.data));
    cookie = r.cookie;

    r = await request(server, 'GET', '/api/me', null, cookie);
    if (r.status !== 200 || r.data.user?.email !== 'e2e@example.com') {
      throw new Error('me failed: ' + JSON.stringify(r.data));
    }

    r = await request(server, 'POST', '/api/token', {}, cookie);
    if (!r.data.accessToken) throw new Error('token failed: ' + JSON.stringify(r.data));

    const token = r.data.accessToken;
    const port = server.address().port;
    const prot = await fetch(`http://127.0.0.1:${port}/api/protected`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const protData = await prot.json();
    if (!prot.ok) throw new Error('protected failed: ' + JSON.stringify(protData));

    // wrong password
    r = await request(server, 'POST', '/api/login', {
      identifier: 'e2e@example.com',
      password: 'bad',
    });
    if (r.status !== 401 || !r.data.invalidCredentials) {
      throw new Error('invalid creds expected: ' + JSON.stringify(r.data));
    }

    originalLog('E2E_PASS');
  } finally {
    console.log = originalLog;
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
