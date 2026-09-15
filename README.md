# SecureID — Login & Registration Journey

Pixel-matched IAM registration and login app with email/SMS OTP, authenticator MFA, HttpOnly sessions, and JWT-protected APIs.

**Live URL:** https://varsh-secureid.vercel.app

## Stack

- HTML / CSS / JavaScript frontend (no SPA framework)
- Node.js + Express backend
- In-memory store (users, OTP challenges, sessions)
- bcrypt password hashing, SHA-256 hashed OTPs, TOTP via `otplib`
- Session cookie: `HttpOnly`, `SameSite=Lax`, `Secure` in production
- Short-lived JWT for `/api/protected` — stored in **memory only**, never `localStorage`

## Run locally

```bash
cd varsh-secureid
npm install
npm run dev
```

Open http://localhost:3000

OTP codes are printed in the terminal:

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

Evaluator helper (not shown in the UI):

```
GET /api/debug/otp?challengeId=<id>
GET /api/debug/otp?email=you@example.com
```

> Serverless cold starts on Vercel reset in-memory data. Complete registration and login in one session.

## Journeys

### Registration

1. Create account (full name, email, +91 mobile, password + strength)
2. Email OTP
3. SMS OTP
4. Choose MFA (Authenticator / SMS / Email)
5. Authenticator QR (if chosen) → TOTP
6. Success → Login

### Login

1. Email/username + password (show/hide, Remember me, Forgot password)
2. Choose MFA method
3. Verify OTP / TOTP
4. Session cookie set → dashboard
5. Dashboard can issue JWT and call `GET /api/protected`

## API

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/api/register` | Create user + email OTP |
| POST | `/api/send-email-otp` | Resend email OTP |
| POST | `/api/verify-email-otp` | Verify email → SMS OTP |
| POST | `/api/send-sms-otp` | Resend SMS OTP |
| POST | `/api/verify-sms-otp` | Verify mobile → MFA setup |
| POST | `/api/mfa/setup` | Start authenticator / SMS / email MFA |
| POST | `/api/mfa/verify` | Enable MFA, complete registration |
| POST | `/api/login` | Credentials → MFA required |
| POST | `/api/send-login-otp` | Send chosen login MFA |
| POST | `/api/verify-login-otp` | Verify MFA → session cookie |
| GET | `/api/me` | Current session user |
| POST | `/api/logout` | Destroy session |
| POST | `/api/token` | Issue JWT (session required) |
| GET | `/api/protected` | JWT Bearer protected |
| GET | `/api/debug/otp` | Test-only OTP lookup |

## Deploy

1. Push to GitHub.
2. Import the repo in Vercel. Set the project name to **`varsh-secureid`**.
3. Optional env: `JWT_SECRET`, `SESSION_SECRET`.

## Internshala — you still need to do this

I cannot send Internshala chat or record your video.

**Part 1 message**

> Part 1 completed. Registration journey is live at https://varsh-secureid.vercel.app

**Part 2 message**

> Part 2 completed. Login journey is on the same link: https://varsh-secureid.vercel.app  
> GitHub: \<repo URL\>  
> I have watched the 3 IAM Basics videos.

**After admin confirmation — live-coding video (15–30 min, no AI, unlisted YouTube)**

1. On the registration screen, add/explain show-hide password and the Weak / Medium / Strong meter in HTML, CSS, and JS.
2. Walk through OTP: button click → `POST /api/send-*` → hashed challenge on the server → verify → response.
3. Walk through session + JWT: `verify-login-otp` creates an HttpOnly cookie, `GET /api/me` reads it, `POST /api/logout` invalidates it, `POST /api/token` issues a JWT, `GET /api/protected` validates `Authorization: Bearer`.
