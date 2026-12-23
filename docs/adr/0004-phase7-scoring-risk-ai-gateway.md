# ADR-0004: Phase 7 — Deterministic Lead Scoring, Stale Deal Risk Episodes & Production AI Gateway

- **Status:** Accepted
- **Date:** 2026-12-23
- **Phase:** Phase 7 (Intelligence Layer)

## Context

Phase 7 introduces BizPilot's intelligence layer:

1. Configurable weighted lead scoring (`Hot`/`Warm`/`Cold`) with explainable breakdowns.
2. Daily automated stale-deal risk detection that alerts without spamming.
3. AI Copilot drafting and interaction summarization that must operate reliably on free-tier deployments (`AI_PROVIDER=disabled`, `REDIS_REQUIRED=false`) while scaling cleanly to Redis-backed multi-replica production.

## Decisions

### 1. Deterministic Rule Engine & Score Precedence

- Lead scores are computed strictly from persisted `LeadScoringRule` rows and `OrganizationSettings.{leadScoreHotThreshold, leadScoreWarmThreshold}`, clamped to `[0, 100]`, with `scoreBreakdownJson` persisted on every automatic evaluation.
- When `LeadCsvImportService` or `LeadService` merges a duplicate lead that has an explicit imported score higher than its auto-scored baseline (`existing.scoreBreakdownJson !== null`), the higher imported score is preserved and `scoreBreakdownJson` is cleared so explicit imports never lose data silently.
- Bulk recalculation (`recalculateOrganizationLeadScores`) processes non-deleted, non-converted leads in bounded batches of 100 to prevent transaction timeouts and excessive memory growth.

### 2. Stale Deal Risk Episode Idempotency

- `stale-deals.job.ts` runs under a pinned-connection PostgreSQL advisory lock (`'job:stale-deals'`) and skips `jobExecutionLog` writes when `flaggedCount === 0` (preserving Neon Free compute quota).
- Each risk episode is stamped atomically using `WHERE riskAlertSentAt IS NULL` so repeated cron ticks never send duplicate `DEAL_AT_RISK` notifications.
- Logging an `Activity`, completing a `Task`, sending a sales email (`sendSalesEmail`), or moving a `Deal` stage resets **both** `isAtRisk = false` **and** `riskAlertSentAt = null`, emitting post-commit `deal:risk_updated` events to pipeline and deal rooms so future stale episodes re-alert accurately.

### 3. Provider-Neutral AI Gateway (BYOK-Ready, Single-Node Compatible)

- `GeminiAdapter` and `OpenAIAdapter` accept `{ apiKey, model }` via constructor config (with `AiGatewayService` injecting validated `env` values by default) so optional per-organization BYOK can be layered post-Phase 9 without refactoring adapters.
- When `AI_PROVIDER=disabled`, the gateway immediately throws `ServiceUnavailableError` (`503`) without consuming rate-limit budget or tripping the circuit breaker.
- Per-user sliding-window rate limiting (`AI_MAX_CALLS_PER_USER_HOUR`) uses `RedisAiUserRateLimiter` when `REDIS_URL` is configured and falls back cleanly to `InMemoryAiUserRateLimiter` when `REDIS_REQUIRED=false`.
- Upstream errors/timeouts trip `AiCircuitBreaker` (`CLOSED` → `OPEN` → `HALF_OPEN`), protecting API latency and logging `SUCCEEDED`/`FAILED`/`RATE_LIMITED`/`CIRCUIT_OPEN` rows to `AiUsageLog` outside uncommitted DB transactions.
- All CRM history passed to prompts is neutralized for embedded delimiter tags and wrapped in `<untrusted_crm_history>...</untrusted_crm_history>`, and outputs are validated strictly with Zod before persisting or returning.

### 4. Outbox-Backed `sendSalesEmail` & Cached Summaries

- `sendSalesEmail` atomically enqueues an `EmailOutbox` row and logs an `EMAIL` `Activity` inside a single `$transaction` (returning `status: "QUEUED"`), keeping external SMTP/Resend I/O outside uncommitted transactions.
- `summarizeInteractions` returns `AISummaryCache` with zero LLM calls whenever `!forceRefresh && cached.sourceLastActivityAt >= entity.lastActivityAt`, invalidating automatically on new activity.

## Consequences

- Zero new mandatory Render or Vercel environment variables are required for Phase 7.
- Free-tier single-node deployments run safely with `AI_PROVIDER=disabled`, `REDIS_REQUIRED=false`, and `CRON_ENABLED=false` while returning clean `503` guidance in the UI.
