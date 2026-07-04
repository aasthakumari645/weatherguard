# WeatherGuard Admin — PRD

## Original Problem Statement
Build a secure, **invite-only weather alert service** that connects a web-based admin dashboard to a Telegram bot.

**Requirements**
- Authentication: Google **AND** GitHub social login.
- Approval workflow: users request access; admin manually approves.
- Telegram integration: approved users receive automated weather alerts.
- Tech stack: **NestJS** (modular) + **React + Tailwind** admin panel + **MongoDB**.
- Scheduling: `node-cron` / `@nestjs/schedule` — alerts every 6 hours.

## User Choices (Jan 2026)
| Setting | Value |
|---|---|
| OAuth providers | Google **and** GitHub |
| Weather API | OpenWeatherMap (`46ec6e...73`) |
| Telegram bot | **@WeatheryBot** (real token in .env) |
| Alert schedule | Every 6 hours (`0 0 */6 * * *`) |
| Admin email | `aasthabitcse25@gmail.com` (auto-promoted on first sign-in) |
| Location capture | City asked at Request-Access time |
| Telegram linking | `/start <10-char code>` deep-link flow |

## Architecture

### Backend — NestJS (`/app/backend`), modular
- **AppModule** — root, wires `ConfigModule`, `MongooseModule`, `ScheduleModule`
- **AuthModule** — Passport (Google, GitHub, JWT), JwtStrategy, GoogleStrategy, GithubStrategy, AuthController (`/api/auth/*`), plus dev-login shim for preview environments
- **UsersModule** — User schema (Mongoose), UsersService (find/create/link/approve)
- **TelegramModule** — TelegramService using `node-telegram-bot-api` in long-polling mode; handles `/start <code>` deep-links
- **WeatherModule** — OpenWeatherMap wrapper via `@nestjs/axios`
- **AlertsModule** — `@Cron('0 0 */6 * * *')` schedule + AlertLog Mongoose collection
- **AdminModule** — Admin-only controllers (stats, users, approve/reject, weather preview, alert logs, run-alerts-now)

**Runs via**: `node /app/backend/dist/main.js` on port 8001 (supervisor-managed).

### Frontend — React (`/app/frontend`)
- **SignIn** page (Google + GitHub buttons, with Demo-login form fallback when OAuth apps aren't registered)
- **OAuthCallback** page — reads `?token=` and stores JWT
- **UserPortal** — Request-Access form (city + reason) → Pending Status with Telegram linking code, deep-link, copy, regenerate
- **AdminDashboard** — 4 stat cards (Pending / Approved / Linked / Alerts Sent), tabs (Pending, All Users, Alert Logs), per-user Weather Preview modal, "Run alerts now" button

**Design**: "Elevated Atmospheric Dark" — Deep slate `#090A0F`, Electric Yellow `#FBBF24` accents, Cabinet Grotesk display font, JetBrains Mono for data, IBM Plex Sans body. Stormy-night hero image for public pages, radar-map texture inside admin weather modal.

## What's Been Implemented (Jan 4, 2026)
- [x] NestJS backend with 5 feature modules + Admin module
- [x] Google + GitHub Passport strategies (**real OAuth credentials now populated**) + Dev-login shim for preview
- [x] JWT auth (7-day) + AdminGuard for `/api/admin/*` routes
- [x] MongoDB models: `User` (with status, telegramLinkCode, telegramChatId), `AlertLog`
- [x] OpenWeatherMap integration (`WeatherService.getCurrentByCity`)
- [x] Telegram bot @WeatheryBot in long-polling mode; `/start <code>` links chat
- [x] 6-hour cron + manual "Run alerts now" endpoint; weather cached per city per run
- [x] Full React admin panel with Tailwind + custom atmospheric theme
- [x] User portal (Request Access → Pending → Telegram link)
- [x] Comprehensive data-testids on every interactive element
- [x] **Telegram approve/reject notifications** — best-effort DM to `telegramChatId` when admin changes user status
- [x] E2E tested twice (16/16 → 22/22 backend; all frontend flows verified)

## Outstanding User-Side Config
- **Google OAuth redirect_uri_mismatch** — the client ID is correct but you need to add
  `https://guard-alert-portal.preview.emergentagent.com/api/auth/google/callback`
  to the "Authorized redirect URIs" list in Google Cloud Console for client id
  `365508766800-r383n7pk13tetnlqopfk7bc73k7jdo9o.apps.googleusercontent.com`. Once
  saved, the Google button will complete OAuth end-to-end.
- GitHub OAuth is fully configured and reaches the consent screen correctly.

## Test Credentials
See `/app/memory/test_credentials.md`

## Backlog / Future
- **P1**: Register real Google + GitHub OAuth apps and populate `GOOGLE_CLIENT_ID` / `GITHUB_CLIENT_ID` env vars. Callback URLs must be:
  - `https://guard-alert-portal.preview.emergentagent.com/api/auth/google/callback`
  - `https://guard-alert-portal.preview.emergentagent.com/api/auth/github/callback`
- **P2**: Per-user alert time-window (currently everyone gets alerts at same 4 daily UTC times)
- **P2**: Severe-weather triggers (temperature spikes, storm warnings) — push alerts outside the 6h schedule
- **P2**: Reject reason capture + optional Telegram notification back to user
- **P3**: Multi-city per user
- **P3**: Alert analytics (delivery rates, opens via Telegram API's `getUpdates` for read receipts)
- Before production: **DONE** — `AUTH_DEV_LOGIN_ENABLED=false` is now set; `/api/auth/dev/login` returns 401 and `/api/auth/providers` reports `dev:false`.

## Deployment Notes
- Backend built via `npx nest build` → `dist/main.js`, launched by supervisor.
- To disable dev-login: set `AUTH_DEV_LOGIN_ENABLED=false` in `/app/backend/.env`.
- Deliverable repo structure (from problem statement) would be `/api` (NestJS) and `/admin` (React); in this preview environment they live at `/app/backend` and `/app/frontend` respectively.
