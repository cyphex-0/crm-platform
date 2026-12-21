# BizPilot CRM — 100% Free-Tier Deployment Runbook (Vercel + Render + Neon)

This guide deploys the `main` branch on a **$0 free-tier stack** with zero paid services and zero credit card requirements on the recommended path, while accounting for upcoming roadmap phases (`Phase 3`–`Phase 9`).

---

## 1. Free-Tier Stack Overview

| Layer                                          | Service                                                     | Free Allowance & Key Constraints                                                                                                                                                            |
| :--------------------------------------------- | :---------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Frontend (`apps/web`)**                      | **Vercel Hobby** (Free)                                     | Native Next.js 15 App Router + CDN external rewrites (120s timeout)                                                                                                                         |
| **Backend (`apps/api`)**                       | **Render Free Web Service** (`plan: free`, `runtime: node`) | 750 free instance-hours/month per workspace, 512 MB RAM, spins down after 15 min idle, no `preDeployCommand`                                                                                |
| **Database (`packages/database`)**             | **Neon Free PostgreSQL**                                    | 1 GB storage, 100 CU-hours/month (~400 active hrs at 0.25 CU), 5-min scale-to-zero, supports `pg_trgm` & `pgcrypto`                                                                         |
| **Keep-Alive Ping**                            | **`cron-job.org`** (Free)                                   | `GET`/`HEAD /health/live` (zero DB, zero Redis)                                                                                                                                             |
| **Redis**                                      | **Disabled (Native Single-Node Fallback)**                  | `REDIS_REQUIRED=false`, `REDIS_URL` omitted — zero external signup or quota. _(Optional free upgrade: Upstash Redis Free, 500K commands/mo, no CC, `rediss://`)_                            |
| **Object Storage** _(required at boot)_        | **Backblaze B2** (Private bucket, **no CC**)                | 10 GB free storage, free egress up to 3× monthly storage. _(Alternative: Cloudflare R2, 10 GB free, unlimited egress, requires card verification)_                                          |
| **Transactional Email** _(required at boot)_   | **Brevo Free SMTP** (**no CC**, no custom domain required)  | 300 emails/day (~9,000/month), single-sender verification. _(Alternative: Resend Free, 100/day / 3,000/mo; sandbox sender delivers only to your own account email without a custom domain)_ |
| **AI Copilot** _(Phase 7; disabled on `main`)_ | **Google Gemini API Free**                                  | `AI_PROVIDER=gemini`, `GEMINI_MODEL=gemini-2.5-flash` via Google AI Studio                                                                                                                  |

---

## 2. Architecture: Same-Origin Proxy + Direct Socket.IO

- **Browser → Vercel (`*.vercel.app`) → Render (`*.onrender.com`)**: `apps/web/next.config.ts` uses `API_PROXY_TARGET` to proxy `/api/v1/:path*`, `/graphql`, and `/health/:path*` over HTTPS.
  - Because `COOKIE_DOMAIN` is **omitted** on Render, `bp_refresh_token` (`HttpOnly`, `Path=/api/v1/auth`) and `bp_has_session` (`Path=/`) are stored as **first-party host-only cookies** on `*.vercel.app` (`Secure`, `SameSite=lax`).
  - Vercel Edge Middleware (`apps/web/src/middleware.ts`) reads `bp_has_session=1` reliably and **excludes** `/api/v1`, `/graphql`, and `/health` from its `matcher` so proxied CSV/logo uploads stream directly through Vercel's CDN rewrite layer without invoking Middleware or hitting the 4.5 MB Middleware/Serverless payload cap.
  - All `/api/v1/auth/*`, `/health/live`, and `/health/ready` responses return `Cache-Control: no-store` so Vercel's CDN never caches cookies or probe bodies.
- **Browser → Render (Direct WSS)**: Vercel rewrites do not proxy persistent WebSocket upgrades, so `NEXT_PUBLIC_SOCKET_URL` points directly at `https://<your-api>.onrender.com`. Socket.IO authenticates strictly via in-memory JWT Bearer token (`auth: { token }`), not cookies.
- **Proxied `Origin` & `TRUST_PROXY_HOPS` note:** Browser same-origin `POST` requests include `Origin: https://<your-app>.vercel.app`, which Vercel forwards to Render. `CORS_ALLOWED_ORIGINS` (with trailing slashes stripped automatically) satisfies `csrf-origin.ts`. Render starts with `TRUST_PROXY_HOPS=1` (protects direct Render endpoints from spoofed `X-Forwarded-For`). If multiple users behind Vercel ever share one IP rate-limit bucket, switch `TRUST_PROXY_HOPS=2` (Render LB + Vercel Edge) after confirming your traffic path.

---

## 3. Frontend (Vercel Hobby) Environment Variables

**Project Settings:**

- **Root Directory:** `apps/web`
- **Framework Preset:** Next.js
- **Install / Build Commands:** managed automatically by `apps/web/vercel.json`:
  - Install: `cd ../.. && pnpm install --frozen-lockfile`
  - Build: `cd ../.. && pnpm turbo build --filter=@bizpilot/web` (`^build` builds `@bizpilot/shared` first)

### A. Required Right Now (`main`)

| Variable                 | Value                             | Notes                                                                                                                                                                                                   |
| :----------------------- | :-------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `API_PROXY_TARGET`       | `https://<your-api>.onrender.com` | Server-only rewrite target (trailing slashes stripped). When set and `NEXT_PUBLIC_API_URL` is unset or blank, `next.config.ts` automatically inlines `NEXT_PUBLIC_API_URL=""` for same-origin requests. |
| `NEXT_PUBLIC_SOCKET_URL` | `https://<your-api>.onrender.com` | Direct Render HTTPS URL for Socket.IO.                                                                                                                                                                  |

### B. Optional Right Now (`main`)

| Variable                        | Default                               | Notes                                                                           |
| :------------------------------ | :------------------------------------ | :------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_URL`           | `""` (when `API_PROXY_TARGET` is set) | Leave unset on Vercel to use same-origin proxy. Set only if bypassing rewrites. |
| `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` | `true`                                | Set to `false` and redeploy to hide Quick Test Login on `/login`.               |
| `NEXT_PUBLIC_DEMO_PASSWORD`     | `BizPilot@2026`                       | Must match Render's `SEED_DEMO_PASSWORD` if changed.                            |
| `NEXT_OUTPUT`                   | unset                                 | **Docker only** (`standalone`). Do **not** set on Vercel.                       |

### C. Upcoming Phases (`implementation_plan.md`)

- **Phases 3–8:** No new required Vercel env vars. Attachments (`/api/v1/attachments`), PDF quotes (`/api/v1/quotations/:id/pdf`), executive exports (`/api/v1/reports/export`), and hosted forms (`/forms/[publicKey]`) route automatically via `API_PROXY_TARGET`. External websites embedding Web-to-Lead snippets call Render's `API_PUBLIC_URL` directly.
- **Local/CI Codegen only:** `GRAPHQL_SCHEMA_PATH` (defaults to `../api/src/graphql/schema.graphql`).

---

## 4. Backend (Render Free) Environment Variables

### A. Required at Boot Right Now (`main`)

| Variable                  | Value / Zod Validation Rule                                                                                    | Notes                                                                                                                                                                                                                                                                                                                                    |
| :------------------------ | :------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`            | `postgresql://USER:PASS@ep-xxx.REGION.aws.neon.tech/neondb?sslmode=require&connection_limit=5&pool_timeout=10` | **Must use Neon's DIRECT (unpooled) host** (no `-pooler` suffix). Both `prisma migrate deploy` and `withAdvisoryLock` (`pg_try_advisory_lock`) require session-level connections (PgBouncer transaction mode breaks both). `connection_limit=5&pool_timeout=10` caps Prisma Client's pool alongside `DATABASE_POOL_MAX=5` for `pg.Pool`. |
| `API_PUBLIC_URL`          | `https://<your-api>.onrender.com` (`z.string().url()`)                                                         | Render service URL (trailing slashes stripped).                                                                                                                                                                                                                                                                                          |
| `WEB_PUBLIC_URL`          | `https://<your-app>.vercel.app` (`z.string().url()`)                                                           | Used for invite and password-reset email links.                                                                                                                                                                                                                                                                                          |
| `CORS_ALLOWED_ORIGINS`    | `https://<your-app>.vercel.app` (comma-separated, non-empty)                                                   | Add any custom domain comma-separated (trailing slashes stripped automatically).                                                                                                                                                                                                                                                         |
| `JWT_ACCESS_SECRET`       | `generateValue: true` (`min 32 chars`)                                                                         | HS256 access token secret.                                                                                                                                                                                                                                                                                                               |
| `JWT_REFRESH_SECRET`      | `generateValue: true` (`min 32 chars`)                                                                         | Must differ from `JWT_ACCESS_SECRET`.                                                                                                                                                                                                                                                                                                    |
| `WEBHOOK_ENCRYPTION_KEY`  | **Exact 64-char hex** (`/^[0-9a-fA-F]{64}$/`)                                                                  | Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` or `openssl rand -hex 32`. **Never** use Render `generateValue: true` (outputs base64).                                                                                                                                                         |
| `METRICS_BEARER_TOKEN`    | `generateValue: true` (`min 16 chars`)                                                                         | Protects `GET /metrics`.                                                                                                                                                                                                                                                                                                                 |
| `S3_ENDPOINT`             | Backblaze B2: `https://s3.<region>.backblazeb2.com` (`z.string().url()`)                                       | Cloudflare R2 alt: `https://<account-id>.r2.cloudflarestorage.com`.                                                                                                                                                                                                                                                                      |
| `S3_REGION`               | B2: e.g. `us-west-004` (`min 1`)                                                                               | R2 alt: `auto`. Must match endpoint region.                                                                                                                                                                                                                                                                                              |
| `S3_BUCKET`               | Private bucket name (`min 1`)                                                                                  | Keep bucket **private** (never public-read).                                                                                                                                                                                                                                                                                             |
| `S3_ACCESS_KEY_ID`        | Key ID (`min 1`)                                                                                               | B2 bucket-scoped Application Key ID.                                                                                                                                                                                                                                                                                                     |
| `S3_SECRET_ACCESS_KEY`    | Secret key (`min 1`)                                                                                           | B2 Application Key.                                                                                                                                                                                                                                                                                                                      |
| `EMAIL_PROVIDER`          | `smtp` (default: Brevo) or `resend`                                                                            | Enforced via Zod `.superRefine`.                                                                                                                                                                                                                                                                                                         |
| `EMAIL_FROM_NAME`         | `BizPilot CRM` (`min 1`)                                                                                       | Display name on outgoing emails.                                                                                                                                                                                                                                                                                                         |
| `EMAIL_FROM_ADDRESS`      | Verified sender email (`z.string().email()`)                                                                   | Must be verified in Brevo (single sender) or Resend.                                                                                                                                                                                                                                                                                     |
| `SMTP_HOST` / `SMTP_PORT` | `smtp-relay.brevo.com` / `587`                                                                                 | Required when `EMAIL_PROVIDER=smtp` (`SMTP_SECURE=false` for STARTTLS).                                                                                                                                                                                                                                                                  |
| `SMTP_USER` / `SMTP_PASS` | Brevo SMTP login / SMTP key                                                                                    | Required in practice for Brevo authentication.                                                                                                                                                                                                                                                                                           |
| `RESEND_API_KEY`          | _(only if `EMAIL_PROVIDER=resend`)_                                                                            | Required when `EMAIL_PROVIDER=resend`.                                                                                                                                                                                                                                                                                                   |

### B. Optional / Pre-Configured in `render.yaml`

| Variable                        | Render Free Value                                | Purpose                                                                                                                                     |
| :------------------------------ | :----------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ |
| `NODE_VERSION`                  | `20`                                             | Pins Node 20 LTS (matches CI and Dockerfiles; avoids bleeding-edge Node 26)                                                                 |
| `NODE_ENV`                      | `production`                                     | Production error masking & cookie behavior                                                                                                  |
| `NODE_OPTIONS`                  | _(omitted — passed to `node` in `startCommand`)_ | Pass `--max-old-space-size=384` directly on `exec node` in `startCommand` (not as a global env var, which caps `tsc` during `buildCommand`) |
| `RUN_MODE`                      | `all`                                            | Single-process API + Socket.IO (+ worker when enabled)                                                                                      |
| `TRUST_PROXY_HOPS`              | `1`                                              | Render reverse proxy (`2` only if needed for Vercel→Render client IP)                                                                       |
| `DATABASE_POOL_MAX`             | `5`                                              | Caps `pg.Pool` (advisory locks) for Neon Free                                                                                               |
| `REDIS_REQUIRED`                | `false`                                          | Native single-node in-memory mode (`REDIS_URL` omitted)                                                                                     |
| `REDIS_URL`                     | _(omitted)_                                      | Optional Upstash `rediss://...` TLS URL                                                                                                     |
| `COOKIE_DOMAIN`                 | _(omitted — do NOT set `""`)_                    | Host-only first-party cookie on `*.vercel.app`                                                                                              |
| `COOKIE_SECURE`                 | `true`                                           | HTTPS only                                                                                                                                  |
| `COOKIE_SAME_SITE`              | `lax`                                            | First-party via Vercel rewrite proxy                                                                                                        |
| `S3_FORCE_PATH_STYLE`           | `false`                                          | Virtual-hosted style for B2/R2 (`true` only for local MinIO)                                                                                |
| `AI_PROVIDER`                   | `disabled`                                       | No LLM key needed on `main`                                                                                                                 |
| `PDF_MAX_CONCURRENT_RENDERS`    | `2`                                              | Memory-safe concurrency for 512 MB RAM (Phase 6)                                                                                            |
| `GRAPHQL_INTROSPECTION_ENABLED` | `false`                                          | Disabled in production                                                                                                                      |
| `CRON_ENABLED`                  | `false`                                          | Zero scheduled jobs registered on `main`                                                                                                    |
| `DISABLE_DEMO_SEED`             | `false`                                          | Set `true` to skip seeding `bizpilot-demo`                                                                                                  |
| `SEED_DEMO_PASSWORD`            | `BizPilot@2026`                                  | Sync with Vercel `NEXT_PUBLIC_DEMO_PASSWORD`                                                                                                |

_Other schema defaults in `apps/api/src/config/env.ts`:_ `SLOW_QUERY_THRESHOLD_MS=250`, `REDIS_KEY_PREFIX=bizpilot:`, `JWT_ACCESS_TTL_SECONDS=900`, `REFRESH_TOKEN_TTL_DAYS=30`, `INVITE_TOKEN_TTL_HOURS=72`, `PASSWORD_RESET_TTL_MINUTES=30`, `LOGIN_MAX_ATTEMPTS=5`, `LOGIN_LOCKOUT_MINUTES=15`, `MAX_ATTACHMENT_BYTES=10485760`, `MAX_LOGO_BYTES=2097152`, `MAX_CSV_IMPORT_BYTES=5242880`, `MAX_CSV_IMPORT_ROWS=10000`, `OUTBOX_BATCH_SIZE=25`, `OUTBOX_MAX_ATTEMPTS=5`, `GRAPHQL_MAX_DEPTH=10`, `GRAPHQL_MAX_COMPLEXITY=1000`, `GRAPHQL_MAX_PAGE_SIZE=100`, `RATE_LIMIT_AUTH_WINDOW_MS=900000`, `RATE_LIMIT_AUTH_MAX=20`, `RATE_LIMIT_GRAPHQL_WINDOW_MS=60000`, `RATE_LIMIT_GRAPHQL_MAX=300`.

### C. Upcoming Phases (`implementation_plan.md`)

| Phase                                        | Variables Activated                                                                                                                                                                                                               | Free-Tier Caution                                                                                                                                      |
| :------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 3 (Attachments & Search)**           | `MAX_ATTACHMENT_BYTES`, existing `S3_*`                                                                                                                                                                                           | Stays inside Backblaze B2's 10 GB free limit.                                                                                                          |
| **Phase 4 (Kanban & Notifications)**         | Existing `CORS_ALLOWED_ORIGINS`, `JWT_ACCESS_SECRET`                                                                                                                                                                              | Single-node in-memory Socket.IO works on 1 Render Free instance.                                                                                       |
| **Phase 5 (Routing, Tasks & Quotas)**        | `CRON_ENABLED=true`, `TASK_REMINDER_CRON`, `OUTBOX_POLL_CRON`, `OUTBOX_BATCH_SIZE`, `OUTBOX_MAX_ATTEMPTS`                                                                                                                         | **Neon Free alert:** 1-min `OUTBOX_POLL_CRON` (`* * * * *`) wakes Neon 24/7 (~180 CU-hrs/mo > 100 CU-hr free quota!). Lengthen intervals on Neon Free. |
| **Phase 6 (Catalog, PDFs & Web-to-Lead)**    | `PDF_MAX_CONCURRENT_RENDERS=2`, `PDF_RENDER_TIMEOUT_MS`, `RATE_LIMIT_PUBLIC_LEAD_WINDOW_MS`, `RATE_LIMIT_PUBLIC_LEAD_MAX`, existing `WEBHOOK_ENCRYPTION_KEY`                                                                      | Pure-JS `pdfmake` fits 512 MB RAM when concurrency ≤ 2.                                                                                                |
| **Phase 7 (Scoring, Risk & AI Copilot)**     | `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash` _(or OpenAI)_, `AI_REQUEST_TIMEOUT_MS`, `AI_MAX_CALLS_PER_USER_HOUR`, `AI_CIRCUIT_BREAKER_THRESHOLD`, `AI_CIRCUIT_BREAKER_COOLDOWN_MS`, `STALE_DEAL_CRON` | Uses in-memory per-user sliding window without Redis.                                                                                                  |
| **Phase 8 (Tracking, Renewals & Analytics)** | `RENEWAL_ALERT_CRON`, `CLEANUP_CRON`, existing `API_PUBLIC_URL`                                                                                                                                                                   | Tracking pixels (`/api/v1/track/open/:token.gif`) & click redirects (`/api/v1/track/click/:token`) must use Render's direct `API_PUBLIC_URL`.          |
| **Phase 9 (Multi-Replica Scale)**            | `REDIS_REQUIRED=true` + `REDIS_URL`, `RUN_MODE=api` / `worker`                                                                                                                                                                    | Only needed beyond 1 replica. Upstash free supports TLS `rediss://` (500K commands/mo).                                                                |

---

## 5. End-to-End Free-Tier Setup Checklist

1. **Neon Free PostgreSQL:** Create project → copy the **direct (unpooled)** connection string (ensure no `-pooler` in hostname) → append `?sslmode=require&connection_limit=5&pool_timeout=10`.
2. **Backblaze B2 (Primary, no CC):** Create a **Private** bucket → create a bucket-scoped Application Key → save `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` (`S3_FORCE_PATH_STYLE=false`).
   - _Cloudflare R2 alternative (card verification required):_ Create private bucket → R2 API token → `S3_REGION=auto`, `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, `S3_FORCE_PATH_STYLE=false`.
3. **Brevo Free SMTP (Primary, no CC, no custom domain):** Create account → verify one sender email → generate an SMTP key → save `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM_ADDRESS`.
   - _Resend alternative:_ Change `EMAIL_PROVIDER=resend` and set `RESEND_API_KEY` (verify a custom domain to send to arbitrary addresses).
4. **Render Free Blueprint (`render.yaml`):**
   - New → Blueprint → connect repo on `main`.
   - Generate `WEBHOOK_ENCRYPTION_KEY`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   - Fill `DATABASE_URL`, `API_PUBLIC_URL` (update right after Render assigns your URL if unknown), `WEB_PUBLIC_URL` + `CORS_ALLOWED_ORIGINS` (temporary `https://placeholder.vercel.app` until Step 5), `S3_*`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM_ADDRESS`.
   - _(Manual Render setup note: set `NODE_VERSION=20` and prepend `mkdir -p "$HOME/bin" && ` before `corepack enable --install-directory "$HOME/bin"` in your Build Command.)_
   - Wait for build + `startCommand` (`prisma migrate deploy` + idempotent `seed.ts` + server boot on `0.0.0.0`) + `/health/live` green. Copy `https://<your-api>.onrender.com`.
5. **Vercel Hobby (`apps/web`):**
   - Import repo → set **Root Directory** to `apps/web`.
   - Add `API_PROXY_TARGET=https://<your-api>.onrender.com` and `NEXT_PUBLIC_SOCKET_URL=https://<your-api>.onrender.com`.
   - Deploy and copy `https://<your-app>.vercel.app`.
6. **Cross-Wire Final URLs on Render:**
   - Update `API_PUBLIC_URL`, `WEB_PUBLIC_URL`, and `CORS_ALLOWED_ORIGINS` (exact `https://<your-app>.vercel.app`, no trailing slash) on Render and trigger a manual deploy.
7. **Verify Live App:**
   - Open `https://<your-app>.vercel.app` → confirm readiness card shows `ready` / `ok`.
   - Sign in with Quick Test Login (`admin@bizpilot.demo`, `manager@bizpilot.demo`, `rep@bizpilot.demo` / `BizPilot@2026`), reload `/dashboard` (verifies first-party cookies + Edge Middleware), and test uploading an org logo in `/settings` (verifies Backblaze B2 / R2 checksum compatibility).

---

## 6. External 10-Minute Keep-Alive Setup (`cron-job.org` Free)

> **CRITICAL WARNING:** **NEVER** point `cron-job.org` at `/health/ready`, `/graphql`, or `/`. `/health/ready` runs `SELECT 1` against Neon PostgreSQL, which wakes Neon's 0.25 CU compute for 5 minutes on every 10-minute ping (~360 active hrs/mo ≈ **90 CU-hours**, nearly exhausting Neon's entire 100 CU-hour/mo free quota from health checks alone).

1. Sign up free at `cron-job.org` → **Create Cronjob**.
2. **URL:** `https://<your-api>.onrender.com/health/live` _(zero DB, zero Redis, un-rate-limited, `Cache-Control: no-store`, logs suppressed)_
3. **Request Method:** `GET` or `HEAD` (both return `200 OK`; `HEAD` sends an empty body) · **Timeout:** `30` seconds.
4. **Schedule (choose one):**
   - **Recommended for headroom under Render's 750 free hours/month** _(especially if you run another free Render service)_: Set timezone to **`Asia/Dhaka`**, custom cron **`*/10 8-23 * * *`** (16 hrs/day ≈ **480 hrs/month**).
   - **24/7 single-service window:** Custom cron **`*/10 * * * *`** (~720–744 hrs/month; leaves little/no headroom for any second free Render service in the same workspace).
5. **Evaluation Safety (`Schedule expires`):** Optionally set **Schedule expires** in `cron-job.org` to automatically pause pings after your demo/evaluation window ends.

---

## 7. Disabling Demo Seed & Quick Test Login Later

When you no longer want public demo credentials active:

1. On **Render**: set `DISABLE_DEMO_SEED=true` (and deactivate or delete the `bizpilot-demo` workspace/users in PostgreSQL if desired).
2. On **Vercel**: set `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=false` and **redeploy** (inlined at Next.js build time).
