# BizPilot CRM — Production Deployment, Backup/DR & Operations Runbook

> **Companion Doc:** For the exact $0 free-tier Vercel Hobby + Render Free + Neon Free + Backblaze B2 + Brevo SMTP setup, see [`vercel-render-deployment.md`](./vercel-render-deployment.md).

---

## 1. Runtime Topology & Deployment Architecture

| Mode                                               | Configuration                                                                                                  | Role                                                                                                                                                                                |
| :------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Unified Single-Node (Free Tier / Small Teams)**  | `RUN_MODE=all`, `REDIS_REQUIRED=false`, `CRON_ENABLED=false                                                    | true`                                                                                                                                                                               | Single API + Socket.IO (+ optional `node-cron` scheduler) process with in-memory fallbacks for rate limiting, Socket.IO adapter, presence, and AI rate limits. |
| **Horizontally Scaled Multi-Replica (Production)** | `RUN_MODE=api` (N replicas) + `RUN_MODE=worker` (1+ replicas), `REDIS_REQUIRED=true`, `REDIS_URL=rediss://...` | Stateless API/WS pods behind TLS LB with `@socket.io/redis-adapter` + dedicated worker node(s) coordinated by pinned-connection PostgreSQL advisory locks (`pg_try_advisory_lock`). |

### Core Health & Observability Endpoints

- **`GET` / `HEAD /health/live`**: Zero-DB, zero-Redis liveness probe (`200 OK`, `Cache-Control: no-store`). Safe for aggressive keep-alive pings (e.g., `cron-job.org`).
- **`GET /health/ready`**: Readiness probe checking PostgreSQL (`SELECT 1`) and Redis (when configured or required). Returns `200` or `503`.
- **`GET /metrics`**: Prometheus exposition format gated by constant-time Bearer token (`METRICS_BEARER_TOKEN`). Exposes:
  - `bizpilot_http_request_duration_seconds`
  - `bizpilot_graphql_operations_total` & `bizpilot_graphql_operation_duration_seconds`
  - `bizpilot_socketio_active_connections` & `bizpilot_socketio_active_rooms`
  - `bizpilot_email_outbox_pending` & `bizpilot_email_outbox_dead_letter`
  - `bizpilot_job_executions_total` (`SUCCEEDED` / `FAILED` / `LOCK_SKIPPED`)
  - `bizpilot_ai_requests_total`, `bizpilot_ai_request_duration_seconds`, `bizpilot_ai_tokens_total`

---

## 2. Zero-Downtime Prisma Migrations (Expand-and-Contract)

All schema changes strictly follow forward-only migrations (`packages/database/prisma/migrations/` — never edit applied migrations, never run `prisma db push` in production).

1. **Always deploy via `prisma migrate deploy --schema=packages/database/prisma`** as a pre-deploy step (or startup gate on Render Free) using a **DIRECT (unpooled)** PostgreSQL connection string (PgBouncer transaction pooling breaks advisory locks and migrations).
2. **Expand-and-Contract Rules for Breaking Changes:**
   - **Adding a required column:** (a) Add nullable column or column with default → deploy code writing both → backfill rows in batches → (b) add `NOT NULL` constraint in a follow-up migration.
   - **Renaming / dropping a column:** (a) Add new column, dual-write → deploy code reading new column → (b) drop old column in a subsequent release.
   - **Partial & `pg_trgm` GIN indexes:** Generate with `prisma migrate dev --create-only`, append raw SQL (`CREATE [UNIQUE] INDEX ... WHERE "deletedAt" IS NULL`), then apply.
3. **Rollback Strategy:** Prefer rolling forward with a corrective migration. If a deployment fails before traffic shifts, roll back the application image while leaving backwards-compatible schema expansions intact.

---

## 3. Backup, WAL PITR & Disaster Recovery Strategy

| Tier                       | Mechanism                                                                                     | Retention            | RPO / RTO Target                    |
| :------------------------- | :-------------------------------------------------------------------------------------------- | :------------------- | :---------------------------------- |
| **Continuous / PITR**      | Managed PostgreSQL WAL archiving (Neon PITR / RDS Automated Backups)                          | 7–30 days            | RPO ≤ 5 min, RTO ≤ 15 min           |
| **Daily Logical Snapshot** | Scheduled `pg_dump -Fc` encrypted and uploaded to a separate private Backblaze B2 / S3 prefix | 30 daily, 12 monthly | RPO ≤ 24 hr, RTO ≤ 30 min           |
| **Object Storage Assets**  | Backblaze B2 / S3 bucket versioning + lifecycle rule                                          | 30 days non-current  | Protected against accidental delete |

### Daily `pg_dump` Command (Recommended Cron)

```bash
TIMESTAMP=$(date -u +%Y%m%dT%H%M%SZ)
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f "bizpilot-${TIMESTAMP}.dump"
# Upload to private off-site S3/B2 backup bucket with server-side encryption
```

### Restore Procedure (Verified Isolated Drill)

```bash
createdb "$RESTORE_DB_NAME"
pg_restore --dbname="$RESTORE_DATABASE_URL" --no-owner --clean --if-exists "bizpilot-${TIMESTAMP}.dump"
```

### Verified Backup & Restore Drill Evidence (2026-12-23)

Executed locally against isolated Docker `postgres:16-alpine` (`bizpilot-postgres`) using `pg_dump -Fc` and `pg_restore`:

- **Archive:** `/tmp/bizpilot_drill.dump` (`189.3K`, custom compressed format)
- **Verification Counts (Source DB === Restored DB):**
  - `_prisma_migrations`: `15` === `15`
  - `public` base tables: `41` === `41`
  - `Organization`: `7` === `7`
  - `User`: `7` === `7`
  - `Lead`: `2` === `2`
- **Cleanup:** Temporary database `bizpilot_phase9_drill_restore` dropped and `/tmp/bizpilot_drill.dump` removed immediately after verification.

---

## 4. Background Jobs & Maintenance (`CLEANUP_CRON`)

All scheduled jobs run under pinned-connection PostgreSQL advisory locks (`withAdvisoryLock`) and skip idle `JobExecutionLog` writes when `processedCount === 0` to preserve Neon Free compute quota:

| Job              | Lock Key             | Env Cron Default                     | Responsibility                                                                                                                                            |
| :--------------- | :------------------- | :----------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `task-reminders` | `job:task-reminders` | `TASK_REMINDER_CRON` (`*/5 * * * *`) | Upcoming/overdue task notifications & outbox emails                                                                                                       |
| `email-outbox`   | `job:email-outbox`   | `OUTBOX_POLL_CRON` (`* * * * *`)     | `FOR UPDATE SKIP LOCKED` email dispatch & stuck lease reclaim                                                                                             |
| `stale-deals`    | `job:stale-deals`    | `STALE_DEAL_CRON` (`0 2 * * *`)      | Daily stale deal risk detection & `DEAL_AT_RISK` alerts                                                                                                   |
| `renewal-alerts` | `job:renewal-alerts` | `RENEWAL_ALERT_CRON` (`0 3 * * *`)   | Tiered contract renewal alerts for `ACTIVE_CUSTOMER` accounts                                                                                             |
| `cleanup`        | `job:cleanup`        | `CLEANUP_CRON` (`30 3 * * *`)        | S3-first purge of expired `CsvImportJob` artifacts, aged auth tokens (7d retention), and aged soft-deleted `Attachment` objects (30d retention, ADR-0003) |

---

## 5. Incident Response & Operational Runbook

- **Graceful Shutdown (`SIGTERM` / `SIGINT`):** `apps/api/src/index.ts` stops accepting new cron ticks, awaits active advisory-locked job completions, closes Socket.IO, stops Apollo Server, drains open HTTP requests, disconnects Prisma, closes `pgPool`, and closes Redis cleanly.
- **`EmailOutbox` Dead-Letter Triage:** Alert when `bizpilot_email_outbox_dead_letter > 0`. Inspect `EmailOutbox.lastError` and verify SMTP/Resend credentials before re-queuing (`status='PENDING'`, `attempts=0`, `nextAttemptAt=NOW()`).
- **PDF Backpressure (`503 Retry-After`):** Indicates `PdfRenderSemaphore` saturation (`PDF_MAX_CONCURRENT_RENDERS`). Scale API replicas horizontally or adjust limit cautiously within container RAM (`2` recommended for 512 MB Render Free).
- **AI Circuit Breaker Open (`503`):** Check `bizpilot_ai_requests_total{status="CIRCUIT_OPEN"}` and upstream Gemini/OpenAI status. Breaker auto-transitions to `HALF_OPEN` after `AI_CIRCUIT_BREAKER_COOLDOWN_MS`.
- **Secret Rotation:** Rotate `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` (forces re-login), `METRICS_BEARER_TOKEN`, and `S3_*` keys via deployment env vars. Rotating `WEBHOOK_ENCRYPTION_KEY` requires re-rotating encrypted `WebLeadForm` webhook secrets.

---

## 6. Google OAuth Setup (Optional)

Google Login uses **OAuth 2.0 Authorization Code Flow + PKCE (`S256`) + OIDC ID Token Verification** (`RS256` JWKS via `jose`). It is **100% optional** — omitting credentials disables Google endpoints (`googleEnabled: false`, `503` on `/api/v1/auth/google`) and cleanly hides Google Sign-In buttons on `/login`, `/register`, and `/accept-invite`.

### Google Cloud Console Configuration

Create an **OAuth 2.0 Client ID** (Application type: **Web application**) under **APIs & Services → Credentials**:

| Environment                    | Authorized JavaScript Origin    | Authorized Redirect URI                                     |
| :----------------------------- | :------------------------------ | :---------------------------------------------------------- |
| **Local Development**          | `http://localhost:3000`         | `http://localhost:4000/api/v1/auth/google/callback`         |
| **Production (Vercel/Render)** | `https://<your-vercel-app>.app` | `https://<your-vercel-app>.app/api/v1/auth/google/callback` |

> Because Vercel rewrites `/api/v1/:path*` to Render, leaving `GOOGLE_CALLBACK_URL` unset in production automatically defaults to `${WEB_PUBLIC_URL}/api/v1/auth/google/callback`, keeping `HttpOnly`, `SameSite=Lax` cookies strictly first-party.

### Environment Variables (Render / API)

```bash
GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=<your-client-secret>
# Optional: defaults to ${WEB_PUBLIC_URL}/api/v1/auth/google/callback
# Set explicitly for local dev without a Next.js /api/v1 proxy:
# GOOGLE_CALLBACK_URL=http://localhost:4000/api/v1/auth/google/callback
```
