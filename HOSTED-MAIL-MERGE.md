# EV Charge Hub email OTP integration

Source: user-provided `ev-charge-hub-updated.zip`, specifically its Supabase `signInWithOtp` / `verifyOtp(type: email)` flow. The archive's TanStack router, role assignment, maps and separate database were not copied into the React Router/Express application. Its documentation was treated as source context, not as new user instructions.

## Changes

- `server/hosted-auth.cjs`: bounded HTTPS provider calls for settings, OTP request, verification and independent session identity check; safe error mapping; no upstream tokens in responses/logs/storage.
- `server/security.cjs`: explicit hosted/SMTP provider selection, shared pending-challenge limits, metadata audit, verified local JWT issuance, concurrent verification guard and accurate health status.
- `server/server.cjs`: test-only transport injection plumbing.
- `server/security.test.cjs`: hosted success/failure/role/mismatched identity/expiry/lockout/disabled-confirmation regressions alongside existing SMTP tests.
- `src/contexts/AuthContext.tsx`: bounded API requests for sending and verification.
- `src/pages/AuthPage.tsx`: provider-neutral messages.
- `scripts/check-mail.cjs` and `scripts/test_real_mailer.cjs`: selected-provider diagnostics and opt-in real inbox test.
- `.env.example`, `README.md`: hosted configuration and provider limitations. Private local `.env` imports only the supplied URL/key and provider selection; existing secrets and data are preserved.

## Validation

Nine isolated backend test groups pass, including the existing SMTP flow. Live hosted settings check confirms reachable service, enabled email login and required confirmation. This is a connectivity check, not proof of email delivery. Actual inbox/code round trip awaits a user-specified recipient. Automated tests never send real email.

No promise of unlimited free mail is made. Existing Lovable/Supabase project quotas apply. Booking emails still require an SMTP sender. If the hosted project sends magic links instead of codes, its email template must expose `{{ .Token }}`; that dashboard setting cannot be changed with the supplied publishable key.

References: https://supabase.com/docs/guides/auth/auth-email-passwordless and https://supabase.com/docs/guides/auth/auth-smtp
