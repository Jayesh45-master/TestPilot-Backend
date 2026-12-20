# TestPilot Backend (Account Service)

Optional account service for the TestPilot Android app — identity, sessions, settings sync and small cloud metadata only. Testing itself stays 100% on-device; this backend never sees tests, recordings, logs, test-account credentials or GitHub tokens.

Stack: **Node.js + TypeScript + Express + PostgreSQL (Prisma) + Nodemailer + JWT**.

---

## 1. Prerequisites

- Node.js 20+ and npm
- A PostgreSQL database (e.g. a free [Supabase](https://supabase.com) project)
- An SMTP account for sending email (Gmail with an app password, Brevo, etc.)
- (Optional) A Google OAuth Web Client ID, for `POST /auth/google`
- (Optional) A GitHub OAuth App's Client ID + Secret, for the GitHub sign-in flow

---

## 2. Setup

### 2.1 Install dependencies

```bash
npm install
```

### 2.2 Configure environment variables

Copy `.env.example` to `.env` and fill in the values:

```bash
cp .env.example .env
```

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | Yes | Postgres connection string used by the running app. On Supabase, use the **Session pooler** URL (port `5432`) — the Transaction pooler (port `6543`) does not support Prisma migrations. |
| `DIRECT_URL` | Yes | Same as `DATABASE_URL` for Supabase; on Neon this is the separate "direct" (non-pooled) string. Used only when running `prisma migrate`, never at request time. |
| `CRON_SECRET` | Yes (on Vercel) | Random secret. Vercel's Cron job sends `Authorization: Bearer <CRON_SECRET>` when it calls `/internal/cron/cleanup`. Generate with `node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"`. |
| `JWT_ACCESS_SECRET` | Yes | ≥32 random bytes. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |
| `CODE_PEPPER` | Yes | Same as above — a separate secret used to HMAC email verification codes. |
| `OAUTH_STATE_SECRET` | Recommended | A separate 32+ byte secret for signing GitHub OAuth state. If omitted during rollout, the app uses a domain-separated key derived from `CODE_PEPPER`. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | Yes | Your SMTP relay's credentials. For Gmail: enable 2-Step Verification, then create an [App Password](https://myaccount.google.com/apppasswords) — the normal account password will not work. |
| `MAIL_FROM` | Yes | The `From` header, e.g. `"TestPilot <no-reply@yourdomain.com>"`. |
| `PUBLIC_API_URL` | Yes | The base URL this server is reachable at (used to build reset-password links and the GitHub OAuth callback URL). Defaults to `http://localhost:4000` for local dev; production should be exactly `https://test-pilot-backend.vercel.app`. Trailing slashes are removed. |
| `APP_SCHEME` | No | Deep link scheme the mobile app registers (default `testpilot`), used for the password-reset and GitHub sign-in redirects. |
| `GOOGLE_WEB_CLIENT_ID` | No | Required for `POST /auth/google`; without it, the endpoint returns a configuration error. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | No | Leave blank to disable GitHub sign-in; its start route returns `503 GITHUB_OAUTH_UNAVAILABLE`. Configure the OAuth app callback as `https://test-pilot-backend.vercel.app/v1/auth/github/callback`. |
| `ACCESS_TOKEN_TTL_SEC` / `REFRESH_TTL_DAYS_KEEP` / `REFRESH_TTL_HOURS_SESSION` | No | Token lifetimes; sensible defaults are already set. |
| `EMAIL_DAILY_CAP` | No | Maximum email attempts per rolling 24-hour window (default `250`). |
| `SIGNUP_LIMIT_PER_HOUR` | No | Per-IP signup limit (default `5`); set to `30` temporarily for a demo if appropriate. |

### 2.3 Set up the database

Run the Prisma migrations against your `DATABASE_URL`:

```bash
npx prisma migrate deploy
```

(Use `npx prisma migrate dev` instead if you're actively changing `prisma/schema.prisma` locally and want new migration files generated.)

### 2.4 Run the server

```bash
npm run dev     # hot-reload dev server (tsx watch)
# or
npm run build && npm start   # compiled production build
```

By default the API listens on `http://localhost:4000`, and all routes are under the `/v1` prefix.

On boot, the server verifies the SMTP connection and logs a warning if it fails — the server still starts, but emails won't send until SMTP is fixed.

### 2.5 Sanity check

```bash
curl http://localhost:4000/v1/health
# {"status":"ok","time":"..."}
```

---

## 3. Project structure

```
src/
├── server.ts              # boot: verifies SMTP, starts the HTTP server
├── app.ts                 # Express app: middleware + route mounting
├── config/env.ts          # Zod-validated environment variables
├── routes/                # auth.routes.ts · me.routes.ts · public.routes.ts
├── controllers/           # one per route group — thin, calls into services
├── services/               # business logic (auth, token, password, me, settings)
├── providers/              # google.ts (ID token verification) · github.ts (OAuth)
├── emails/                  # branded HTML email templates + shared layout
├── mail/                    # transport.ts (Nodemailer) · outbox.worker.ts (senders)
├── middleware/              # auth, validation, rate limiting, error handling
├── schemas/                 # Zod request schemas (auth, me, settings)
├── utils/                   # crypto, errors, logger, prisma client
└── jobs/housekeeping.ts     # (stub) periodic cleanup of expired rows

src/static/model-manifest.json # source copy of the public model metadata
prisma/
├── schema.prisma           # the full data model
└── migrations/             # generated SQL migrations

static/
├── model-manifest.json      # served at GET /v1/model/manifest
├── app-latest.json          # served at GET /v1/app/latest
└── legal/terms.html, privacy.html

test/
├── unit/                    # service, provider and middleware tests
└── integration/             # HTTP endpoint tests
```

---

## 4. API reference

Base URL: `http://localhost:4000/v1` (or your deployed `PUBLIC_API_URL` + `/v1`).

Protected routes require `Authorization: Bearer <accessToken>`.

### 4.1 Auth (`/v1/auth`)

| Method & path | Auth | Purpose |
|---|---|---|
| `POST /signup` | – | Create an account, sends a 6-digit email verification code |
| `POST /verify-email` | – | Verify the code, returns tokens + user (also sends the Welcome and New-login emails) |
| `POST /resend-code` | – | Resend the verification code (same response whether or not the email exists) |
| `POST /login` | – | Email + password login, returns tokens + user, sends a New-login alert |
| `POST /refresh` | – | Rotates a refresh token for a new access + refresh token pair (detects token reuse) |
| `POST /logout` | – | Revokes one session by its refresh token |
| `POST /logout-all` | Bearer | Revokes every session for the current user |
| `POST /forgot-password` | – | Always returns `202`; emails a reset link if the account exists |
| `POST /reset-password` | – | Sets a new password from a reset token, revokes all sessions |
| `POST /google` | – | Sign in with a Google ID token (requires `GOOGLE_WEB_CLIENT_ID`) |
| `GET /github/start` | – | Redirects to GitHub's OAuth authorize page |
| `GET /github/callback` | – | GitHub's redirect target; redirects to the app with a handoff code or `testpilot://auth/github?error=failed` |
| `POST /github/exchange` | – | Exchanges the one-time deep-link code for TestPilot tokens |

### 4.2 Account (`/v1/me`) — all require `Authorization: Bearer`

| Method & path | Purpose |
|---|---|
| `GET /` | Get the current user |
| `PATCH /` | Update the display name |
| `POST /password` | Change password (revokes all other sessions, sends a notice email) |
| `GET /identities` | List linked sign-in methods (password / google / github) |
| `GET /sessions` | List active sessions/devices |
| `DELETE /sessions/:id` | Revoke a specific session |
| `GET /settings` | Get the synced settings document (`{version, settings}`) |
| `PUT /settings` | Update settings with optimistic concurrency (`baseVersion`); `409 SETTINGS_CONFLICT` on mismatch |
| `DELETE /` | Delete the account (requires `confirm: "DELETE"` and password, where applicable) |

### 4.3 Public (`/v1`)

| Method & path | Purpose |
|---|---|
| `GET /health` | Uptime check |
| `GET /model/manifest` | On-device AI model metadata (static JSON) |
| `GET /app/latest` | App update check (static JSON) |
| `GET /legal/terms` | Terms of Service page |
| `GET /legal/privacy` | Privacy Policy page |
| `GET /r/reset?token=...` | HTML redirect page → deep links into the app to complete a password reset |

All error responses share one shape:

```json
{ "error": { "code": "EMAIL_TAKEN", "message": "This email already has an account.", "fields": {}, "retryAfterSec": 0 } }
```

---

## 5. Email notifications

Branded HTML templates live in `src/emails/`, sent via `src/mail/outbox.worker.ts`:

| Template | Sent when |
|---|---|
| Verify email | Signup, or resend-code |
| Welcome | First successful email verification, or first social sign-in |
| New login alert | Every login (password, Google, or GitHub) — includes device and timestamp; no third-party IP geolocation lookup is used |
| Reset password | Forgot-password |
| Password changed | Password changed or reset |
| Account deleted | Account deletion |

In development, every send logs an [Ethereal](https://ethereal.email) preview URL to the console so you can view the rendered email without needing a real inbox.

---

## 6. Deploying to Vercel

The app is built to run as a Vercel serverless function.

1. Push this repo to GitHub.
2. Create a Postgres database (Neon or Supabase) and copy its pooled (`DATABASE_URL`) and direct (`DIRECT_URL`) connection strings.
3. Run migrations from your own machine first: `DATABASE_URL=... DIRECT_URL=... npx prisma migrate deploy`.
4. On [vercel.com](https://vercel.com), import the repo. Build command `npm run build` (runs `prisma generate` then `tsc`).
5. Add every variable from `.env.example` in Project Settings → Environment Variables (Production and Preview).
6. Deploy, then check `https://<project>.vercel.app/health`.
7. `vercel.json` registers a daily Cron job that calls `/internal/cron/cleanup` to delete expired codes, tokens and old login attempts — it requires the `CRON_SECRET` header Vercel sends automatically.
8. Point the Flutter app's `API_BASE_URL`, plus the Google/GitHub OAuth redirect settings, at the Vercel URL.

## 7. Notes

- CORS is intentionally left disabled — the mobile app doesn't need it.
- Rate limiting is applied per-route and returns JSON. The per-IP limiter is in-memory and remains soft on Vercel; login failures are additionally limited per email using PostgreSQL `login_attempts`.
- Email sending uses unpooled SMTP connections with timeouts and a PostgreSQL-backed daily cap. Non-essential welcome/security notices are logged and ignored if delivery fails; verification and password-reset emails remain required.
- Clients should handle `503 EMAIL_TEMPORARILY_UNAVAILABLE` for required email delivery and the JSON `429 RATE_LIMITED` response for request throttling.
- GitHub OAuth calls have response checks and timeouts. Configure `OAUTH_STATE_SECRET` separately in production for independent secret rotation.
- Docker is **not** used for this project; run Node and Postgres directly.
- Argon2 hashing uses `@node-rs/argon2` (prebuilt native binaries) instead of the `argon2` package, since Vercel's serverless runtime can fail to load argon2's compiled-on-install binary.
