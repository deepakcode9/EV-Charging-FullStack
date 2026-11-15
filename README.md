# EV Charging Station Management System (CSMS) & Full-Stack Platform

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/deepakcode9/EV-Charging-FullStack)

---

### 🚀 One-Click Instant Cloud Hosting
You can deploy this full-stack application to the cloud for free with a single click:
1. Click the **Deploy to Render** button above (or visit **[https://render.com/deploy?repo=https://github.com/deepakcode9/EV-Charging-FullStack](https://render.com/deploy?repo=https://github.com/deepakcode9/EV-Charging-FullStack)**).
2. Render will automatically read `render.yaml`, install dependencies, compile the React 18 production bundle, and launch the CSMS Express backend.
3. Your application will be live at an instant public HTTPS URL!

---

This is the React/Vite/TypeScript + Express/Nodemailer project whose backend is server/server.cjs. Its development frontend is **http://localhost:8081** and API port is **5000**. The other Desktop project at port 8080 is a different checkout.

## Current delivery status

The email OTP flow from **ev-charge-hub-updated.zip** is integrated into this project. The existing local `.env` now selects `AUTH_PROVIDER=supabase` and uses the archive's Lovable Cloud URL and publishable key. The live provider settings endpoint responds successfully, email login is enabled, and email confirmation is required. Gmail credentials are no longer needed for login with this selected provider. Actual inbox delivery has **not** been verified yet; no recipient was provided. Provider quotas and sending restrictions still apply.

The backend requests a code from the hosted provider, validates that code and the resulting confirmed email identity with the provider, then issues this application's JWT. Existing local user IDs, bookings and profiles are retained. Provider sessions are neither returned to the frontend nor persisted. Local allow-lists still control privileged roles; client-supplied roles are ignored.

The archive does not implement booking confirmation emails. Those still use the separate optional SMTP sender and accurately report `email_sent: false` if no sender is configured. Supabase Auth cannot send arbitrary booking emails.

## Start the project

1. Run npm install if dependencies are missing.
2. Copy .env.example to .env if .env does not exist. Never overwrite your existing private config accidentally.
3. Run npm run init:secrets to initialize private random JWT_SECRET and OTP_SECRET. Values are saved locally, not printed; existing strong values are preserved. SMTP credentials are not written by the application or an HTTP endpoint.
4. For the already-integrated local project, hosted auth settings are configured. On another machine, set AUTH_PROVIDER=supabase, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY from your own connected project. The source ZIP intentionally excludes `.env`. To use Gmail instead, select AUTH_PROVIDER=smtp and follow the sender setup below.
5. Terminal 1: **npm run server**. Terminal 2: **npm run dev**. Or use **npm run dev:all**.
6. Open http://localhost:8081/auth. Enter your email, request the code, then enter only the code from your inbox. Complete your profile after verification.

## Free Gmail App Password setup

This is optional for hosted login. Set AUTH_PROVIDER=smtp to use it for login, or configure SMTP for booking emails while keeping AUTH_PROVIDER=supabase.

- Enable 2-Step Verification on the sender's Google account.
- Create an App Password at https://myaccount.google.com/apppasswords. Google guide: https://support.google.com/accounts/answer/185833. Some managed/Advanced Protection accounts do not support App Passwords.
- Set SMTP_HOST=smtp.gmail.com and SMTP_PORT=465.
- Set SMTP_USER to the sender's Gmail address, SMTP_PASS to its App Password and MAIL_FROM to that sender address. Never use a normal Gmail password, paste credentials in chat, or put secrets in VITE_ variables.
- Run **npm run mail:check**. This checks SMTP authentication without sending an email.
- Restart npm run server after changing .env. Startup verifies SMTP and reports a safe status. Connection/authentication failures are not logged with passwords.

## Real inbox acceptance test

For an opt-in real delivery test, set OTP_TEST_RECIPIENT in your private .env to an inbox you own and run **npm run test:mail** in an interactive terminal. This sends one actual OTP, prints provider acceptance time, asks for the inbox code with hidden input and verifies it. It never prints the OTP or token. Do not run this test against somebody else's inbox. If no recipient/sender is configured it exits with a clear error and sends nothing.

## Security behavior

- SMTP mode: six-digit crypto.randomInt OTP, HMAC-SHA256, private OTP_SECRET and constant-time comparison. Hosted mode: the provider generates/delivers/verifies OTP; the local server additionally requires a pending challenge, a confirmed matching mailbox, five-minute expiry and five-attempt limit. The hosted email template must include `{{ .Token }}` for a six-digit code, rather than only a magic link. If it sends a link, change the template in the connected project's Auth settings; the publishable API key cannot edit templates.
- No OTP in app API responses, app console logs or db.json. Challenges are memory-only, single use, and invalid after restart or five wrong attempts. Wrong, locked and expired challenges share a generic error.
- Per email: sixty-second resend cooldown and five requests per hour. The hourly ledger survives successful verification and lockout within the running process. Rate slots are reserved before awaiting either provider, blocking parallel sends. Per-IP limits apply to both sending and verification. Provider quotas may impose additional limits.
- Signed HS256 JWTs expire in seven days, enforce issuer/audience and are checked against a verified server-side user on every protected request. Old fake or unsigned tokens do not work.
- New users default to driver. Set ADMIN_EMAILS or STATION_OWNER_EMAILS as server-controlled comma-separated email allow-lists, then restart. Users still must prove mailbox ownership through OTP. The login/profile form cannot grant an owner/admin role.
- Station owners manage only their assigned/created stations. Drivers see their own bookings. Booking user id/email come from the authenticated server identity; request-body impersonation fields are ignored.
- Admin-only email audit logs contain metadata, never message bodies or OTPs. The public mail-config endpoint, test OTP endpoint and EmailSettingsModal are removed.
- Old persisted OTP and mail-config fields are removed during startup migration; existing users, stations and bookings are retained. Existing users must reverify. JSON writes use unique temporary files and atomic rename; corrupt data is not silently replaced.
- Actual booking confirmation/cancellation email is dispatched only by the Express backend. User-supplied HTML values are escaped. The old client notification helper is only an escaped preview/deprecated guard.
- CORS accepts the configured frontend origin and its localhost/127.0.0.1 equivalent. No production-wide origin wildcard.
- .env, .env.* and server/data are ignored; .env.example contains no real credentials. The ZIP script excludes private runtime files.

## Verification commands

- npm run test:security — isolated backend acceptance tests; mock emails are captured only inside NODE_ENV=test, never exposed over HTTP.
- npm test — includes the forged-localStorage/invalid-JWT frontend regression test.
- npm run typecheck
- npm run lint — existing Fast Refresh warnings may remain; errors must be zero.
- npm run build

No browser automation script assumes a master code. scripts/test_clean_otp_flow.cjs and scripts/verify_security_acceptance.cjs run the isolated acceptance suite. Booking/station/profile mutations use the JWT-authenticated Express API, with no alternate Supabase write fallback.

## File-wise change summary

See OTP-CHANGELOG.md for implementation changes and exact test status. Server-side records remain in server/data/db.json; back it up privately. OTP state and in-process rate limits reset when the backend is restarted. SMTP provider sending limits still apply.
