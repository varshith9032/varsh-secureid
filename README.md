# SecureID — Login & Registration Journey

IAM-style registration and login with email/SMS OTP MFA, server-side sessions, and JWT-protected APIs.

**Live URL (after deploy):** https://varsh-secureid.vercel.app

**GitHub:** https://github.com/varshith9032/varsh-secureid

## Stack

- HTML / CSS / JavaScript frontend
- Node.js + Express backend
- In-memory user / OTP / session store (assignment demo)
- bcrypt password hashing, hashed OTPs, HttpOnly session cookies, short-lived JWTs

## Run locally

```bash
cd secureid
npm install
npm start
```

Open http://localhost:3000

**OTP codes** are printed in the terminal as simulated delivery:

```text
[SIMULATED EMAIL]
To: you@example.com
OTP: 482913
```

```text
[SIMULATED SMS]
To: +919876543210
OTP: 193847
```

## Flows

### Registration (Part 1)

1. Create account (username, email, phone, password)
2. Email OTP → verify
3. SMS OTP → verify
4. MFA enabled → registration success → login

### Login (Part 2)

1. Email/username + password
2. Choose MFA method (Email OTP or SMS OTP)
3. Verify OTP → session cookie set → dashboard
4. Dashboard can issue JWT (`POST /api/token`) and call `GET /api/protected`

## API endpoints

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/register` | Start registration + email OTP |
| POST | `/api/send-email-otp` | Resend email OTP |
| POST | `/api/verify-email-otp` | Verify email OTP → send SMS OTP |
| POST | `/api/send-sms-otp` | Resend SMS OTP |
| POST | `/api/verify-sms-otp` | Verify SMS OTP → MFA enabled |
| POST | `/api/login` | Validate credentials → MFA |
| POST | `/api/login/select-mfa` | Choose email/SMS for login MFA |
| POST | `/api/send-login-otp` | Resend login OTP |
| POST | `/api/verify-login-otp` | Verify login OTP → session |
| GET | `/api/me` | Current session user |
| POST | `/api/logout` | Destroy session |
| POST | `/api/token` | Issue JWT (requires session) |
| GET | `/api/protected` | JWT-protected resource |

## Deploy to Vercel

Project is already on GitHub: https://github.com/varshith9032/varsh-secureid

### Option A — Vercel dashboard (recommended)

1. Go to https://vercel.com/new
2. Import **`varshith9032/varsh-secureid`**
3. Set project name to **`varsh-secureid`**
4. Deploy (no build command needed; Node serverless entry is `api/index.js`)
5. Optional: add env `JWT_SECRET`

### Option B — CLI

```bash
npx vercel login
npx vercel --name varsh-secureid --prod
```

> Note: In-memory storage resets when the serverless instance cold-starts. For demos, complete registration + login in one continuous session.

## Internshala submission checklist

- [ ] Hosted on Vercel — share `https://varsh-secureid.vercel.app`
- [ ] Code on GitHub — share the repository link
- [ ] Confirm you watched the **IAM Basics** videos (3 total)
- [ ] Part 1 message with Vercel link when registration is done; Part 2 when login is done

## Security notes (assignment)

- Passwords hashed with bcrypt
- OTPs generated only on the server; never returned in API JSON
- OTP stored as SHA-256 hash; short expiry; attempt limit; single-use
- Session cookie: `HttpOnly`, `SameSite=Lax`, `Secure` in production
- JWT kept in memory on the client — **not** `localStorage`
