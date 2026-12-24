# BizPilot CRM — Engineering Progress Tracker

- **Active Feature Branch:** `phase-9-hardening-e2e-release` (branched from `origin/main` `77bcb07` after PR #13 merged Phase 8B)
- **Completed Phases:** `Phase 0A`, `Phase 0B`, `Phase 1`, `Phase 2`, `Phase 3`, `Phase 4`, `Phase 5`, `Phase 6`, `Phase 7`, `Phase 8A`, `Phase 8B`, `Phase 9` (+ free-tier production deployment & demo experience on `main`)
- **Overall Status:** **BizPilot CRM is 100% Complete (Phase 0A–Phase 9)** and hardened for production release against live local Docker services (`PostgreSQL`, `Redis`, `MinIO` `bizpilot-assets`, `Mailpit`): **15/15** forward-only migrations (zero schema changes in Phase 9), **CLEANUP_CRON** S3-first purge job, full **Prometheus `/metrics`** + **SIGTERM** graceful shutdown drill, **OWASP / Multi-Tenant / WCAG AA** hardening, **3-Role Playwright E2E** + **`k6` load/stress** suites, verified **`pg_dump`/`pg_restore` drill**, **`DEPLOYMENT.md`**, and **CI multi-stage Docker builds**.

---

## Completed Phases & Milestones

| Phase / Milestone     | Scope                                                                               | Status   | Key Artifact / Migration                                                                                                                                                                                       |
| :-------------------- | :---------------------------------------------------------------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 0A**          | Monorepo foundation, shared primitives, fail-fast env, DB client & extensions       | Complete | `packages/database/prisma/migrations/000000000000_init_extensions/migration.sql`, `docs/adr/0001-monorepo-and-hybrid-api.md`                                                                                   |
| **Phase 0B**          | Hybrid Express + Apollo GraphQL + Socket.IO scaffold, Next.js shell, CI & E2E smoke | Complete | `apps/api/src/app.ts`, `.github/workflows/ci.yml`, `tests/e2e/smoke.spec.ts`                                                                                                                                   |
| **Phase 1**           | Multi-Tenant Auth, RBAC, Workspace Bootstrap, Audit Log & Recycle Bin               | Complete | `packages/database/prisma/migrations/20261216152929_phase_1_auth_tenancy_governance/migration.sql`, `docs/adr/0002-phase1-auth-tenancy-and-extension-hooks.md`                                                 |
| **Phase 2**           | Lead Management, Deduplication, Streaming S3 CSV Import/Export & Atomic Conversion  | Complete | `packages/database/prisma/migrations/20261219132500_phase_2_hardening_and_indexes/migration.sql`, `apps/api/src/modules/leads/`, `apps/web/src/app/(dashboard)/leads/`                                         |
| **Production & Demo** | Free-tier Vercel + Render + Neon + B2 deployment, 3-role demo seed & public landing | Complete | `render.yaml`, `apps/web/vercel.json`, `docs/operations/vercel-render-deployment.md`, `packages/database/src/bootstrap/demo-seed.ts` (`origin/main` `eeb8d12`)                                                 |
| **Phase 3**           | 360° Profiles, Unified Timeline, S3 Attachments, `Ctrl+K` Search & Saved Views      | Complete | `20261220160723_phase_3_attachments_saved_views_search`, `20261221153333_phase_3_saved_view_presets_unique_index`, `docs/adr/0003-phase3-profiles-attachments-search.md`                                       |
| **Phase 4**           | Real-Time Kanban Pipeline, Deal Lifecycle, Socket.IO Sync & Notification Center     | Complete | `20261222192624_phase_4_kanban_notifications`, `apps/api/src/modules/deals/`, `apps/api/src/modules/notifications/`, `apps/web/src/app/(dashboard)/pipeline/`                                                  |
| **Phase 5**           | Automated Lead Routing, Follow-Up Tasks, `node-cron` Reminders, Outbox & Quotas     | Complete | `20261223063946_phase_5_routing_tasks_quotas`, `20261223075220_phase_5_hardening_quota_unique_outbox_lease`, `apps/api/src/modules/{routing,tasks,quotas}/`, `apps/api/src/jobs/`                              |
| **Phase 6**           | Product/Service Catalog, Branded PDF Quotations & Web-to-Lead Capture               | Complete | `20261223081612_phase_6_catalog_quotations_web_to_lead`, `apps/api/src/modules/{catalog-quotations,web-to-lead}/`, `apps/web/src/app/(dashboard)/{catalog,settings/web-forms}/`, `(public)/forms/[publicKey]/` |
| **Phase 7**           | Weighted Lead Scoring, Stale Deal Risk Detection & AI Copilot                       | Complete | `20261223083936_phase_7_intelligence_ai_copilot`, `docs/adr/0004-phase7-scoring-risk-ai-gateway.md`, `apps/api/src/modules/{scoring-risk,ai-copilot}/`, `apps/api/src/infrastructure/ai/`, `/settings/scoring` |
| **Phase 8A**          | Email Templates & Open/Click Tracking (F13) + Post-Sale Renewals & Lifecycle (F14)  | Complete | `20261223092103_phase_8a_email_templates_tracking`, `apps/api/src/modules/{email-engagement,renewals}/`, `apps/api/src/jobs/renewal-alerts.job.ts`, `/email-templates`, Company 360° Contract & Renewal widget |
| **Phase 8B**          | Live Deal Presence & `@mentions` (F15) + CTE Analytics & CSV/PDF Exports (F11)      | Complete | `20261223094053_phase_8b_deal_mentions_analytics`, `apps/api/src/realtime/`, `apps/api/src/modules/analytics/`, `/analytics`, `/deals/[id]` Presence & `@mentions`, `/leads` `SavedViewsBar`                   |
| **Phase 9**           | Hardening, `CLEANUP_CRON`, `/metrics`, OWASP/A11y, E2E/k6, DR Runbook & CI          | Complete | `apps/api/src/jobs/cleanup.job.ts`, `apps/api/src/graphql/plugins/metrics.plugin.ts`, `tests/e2e/*-journey.spec.ts`, `tests/load/*.k6.js`, `docs/operations/DEPLOYMENT.md`, `.github/workflows/ci.yml`         |

---

## Phase 1 Deliverables Summary

### Database & Shared Validation (`packages/database`, `packages/shared`)

- Added all 12 Phase 1 models and 6 enums (`Organization`, `OrganizationSettings`, `OrganizationCurrencyRate`, `PipelineStage`, `WinLossReason`, `LeadScoringRule`, `User`, `RefreshSession`, `Invitation`, `PasswordResetToken`, `AuditLog`, `JobExecutionLog`) and applied forward migration `packages/database/prisma/migrations/20261216152929_phase_1_auth_tenancy_governance/migration.sql`.
- Updated `packages/database/src/index.ts`, `packages/database/prisma/seed.ts`, and `packages/shared/src/contracts/enums.ts` + `packages/shared/src/validation/common.schemas.ts`.

### Infrastructure & Domain Services (`apps/api/src`)

- **Storage & Email Infrastructure:**
  - `apps/api/src/infrastructure/storage/s3-storage.service.ts` (private S3/MinIO object upload, stream download, and delete via `@aws-sdk/client-s3`).
  - `apps/api/src/infrastructure/email/{email.factory.ts,email-templates.ts,resend.adapter.ts,nodemailer.adapter.ts}` (post-commit Resend / Nodemailer SMTP transactional dispatch).
- **Domain Services:**
  - `apps/api/src/modules/audit-recycle/audit-log.service.ts` (append-only `record(tx, entry)` with `changedFieldsJson` calculation and secret key redaction + filtered pagination).
  - `apps/api/src/modules/audit-recycle/recycle-bin.service.ts` (pluggable `RecycleBinRegistry` + transactional restore/purge + post-commit cleanup + surviving `AuditLog`).
  - `apps/api/src/modules/organizations/workspace-bootstrap.service.ts` (transactional bootstrap of `OrganizationSettings`, 7 `PipelineStage`s, default `WON`/`LOST` `WinLossReason`s, and starter `LeadScoringRule`s from `packages/database/src/bootstrap/default-workspace-config.ts`).
  - `apps/api/src/modules/auth/{auth.service.ts,cookies.ts}` (Argon2id hashing, account lockout, opaque SHA-256 `RefreshSession` rotation with `tokenFamilyId` reuse detection, `Invitation` `SELECT ... FOR UPDATE` acceptance, `PasswordResetToken`, host-only `HttpOnly` cookie helpers + `bp_has_session`).
  - `apps/api/src/modules/organizations/{organization.service.ts,user-management.service.ts,pipeline-stage.service.ts}` (profile/settings/currency rates, Last-Admin `409` safeguard, offboarding deactivation hook, stage invariant enforcement, magic-byte validated PNG/JPEG/WebP logo upload/streaming).

---

## Phase 2 Deliverables Summary

### Workspace, Database & Migrations (`pnpm-workspace.yaml`, `packages/database`)

- Replaced placeholder strings in `pnpm-workspace.yaml` `allowBuilds` with explicit booleans.
- Configured `"prisma": { "schema": "prisma" }` and explicit `--schema prisma` on `db:generate`, `db:migrate`, and `db:deploy` in `packages/database/package.json`.
- Re-exported all Phase 2 models/types (`OrganizationSequence`, `Company`, `Contact`, `Lead`, `LeadOwnershipHistory`, `Deal`, `DealStageHistory`, `CsvImportJob`, `CsvImportRow`, `Activity`) from `packages/database/src/index.ts`.
- Split multi-file Prisma schemas (`crm.prisma`, `organization.prisma`, `user.prisma`, `jobs.prisma`) and applied forward-only hardening migration `packages/database/prisma/migrations/20261219132500_phase_2_hardening_and_indexes/migration.sql`:
  - Dropped erroneous partial `UNIQUE` indexes (`Lead` email/phone, `Company` phone, `Deal` title, `Contact` phone), keeping partial `UNIQUE` solely on `Contact(organizationId, normalizedEmail) WHERE "deletedAt" IS NULL AND "normalizedEmail" IS NOT NULL`.
  - Added non-unique `Company(organizationId, deletedAt, normalizedPhone)` index.
  - Aligned `Deal.expectedCloseDate` to `DATE`, removed hardcoded `@default("USD")` from `Deal.currency`, added `DealStageHistory.{durationInPreviousStageSeconds,note}`, `LeadOwnershipHistory.reason`, and `CsvImportJob.expiresAt`, and backfilled `fullName` / `normalizedName`.

### RBAC, Extension Hooks & Recycle Bin (`packages/shared`, `apps/api`)

- Added `Permission.ACTIVITIES_READ` in `packages/shared/src/security/rbac.ts` (granted to `ADMIN`, `MANAGER`, and `REP`) and wired `activity`, `activities`, and `Activity.actor` resolvers to `ACTIVITIES_READ`.
- Registered Phase 2 handlers in `apps/api/src/modules/organizations/phase2-hooks.ts` (invoked from `apps/api/src/app.ts`):
  - `PortfolioReassignmentRegistry`: transfers non-deleted non-converted `Lead`s (recording `LeadOwnershipHistory` with `REASSIGN_ON_DEACTIVATE`) and open `Deal`s inside `deactivateUser`'s `$transaction`.
  - `StageDealMigrationRegistry`: counts active non-deleted `Deal`s and migrates them atomically to `migrateDealsToStageId` with sequential `position`, `stageEnteredAt`, and `DealStageHistory` (`durationInPreviousStageSeconds`).
- Hardened `apps/api/src/modules/audit-recycle/recycle-bin.adapters.ts` to expose and clear real `deletedById`, validate active parent `Company` on `Contact` restore, and validate active `PipelineStage`/`Company`/`Contact` on `Deal` restore.

### Domain Services & Streaming S3 CSV Pipeline (`apps/api/src/modules`)

- Removed 4 unmounted dead REST route/controller pairs (`company`, `contact`, `deal`, `activity`); GraphQL serves as the primary transport for those entities per ADR-0001.
- **`LeadService` (`apps/api/src/modules/leads/lead.service.ts`):** org-wide active `Lead` + `Contact` deduplication (`normalizeEmail` + E.164 `normalizePhone` using `OrganizationSettings.defaultPhoneCountry`), `repVisibilityScope` (`OWN_ASSIGNED` defaulting & isolation), `scoreTier` computed from `OrganizationSettings` thresholds, `LeadOwnershipHistory` on create/update/merge/bulk-assign, ascending UUID batch locking, `deletedById` tracking, `mapUniqueViolation` (`P2002` → `409`), and atomic `convertLeadToDeal` (`SELECT ... FOR UPDATE`, advisory locks, rejects closed stages, supports `existingCompanyId`/`existingContactId`, `PROSPECT` company without copying lead phone, `OrganizationSettings.defaultCurrency` + `OrganizationCurrencyRate` + `decimal.js`, `position = max + 1000`, `DealStageHistory`, `Activity` migration + `SYSTEM` conversion activity, `AuditLog`).
- **Streaming CSV Import/Export (`lead-csv-import.service.ts`, `lead-csv.controller.ts`, `lead.route.ts`):**
  - `GET /api/v1/leads/import/config`: returns live `env.MAX_CSV_IMPORT_BYTES` and `env.MAX_CSV_IMPORT_ROWS`.
  - `POST /api/v1/leads/import/inspect`: streaming multipart upload bounded by `env.MAX_CSV_IMPORT_BYTES`, UTF-8 BOM + CRLF/LF, S3 upload, stream draining to prevent `ECONNRESET`.
  - `POST /api/v1/leads/import/parse`: S3 stream parsing via `csv-parse`, Zod validation, `env.MAX_CSV_IMPORT_ROWS`, org-wide batched dedup against active `Lead`, `Contact`, and intra-CSV rows, persists `CsvImportJob` (`expiresAt`) + `CsvImportRow`s.
  - `POST /api/v1/leads/import/:jobId/commit`: 200-row transactional chunks with per-row savepoint isolation, cached owner checks, non-destructive `MERGE` enrichment (+ `AuditLog` for Contact merges), `COMPLETED` status with exact counts, and temp-file S3 upload with exact `ContentLength` for `errorReportStorageKey`.
  - `GET /api/v1/leads/import/:jobId/errors` & `GET /api/v1/leads/export`: formula-safe streaming CSV using `@bizpilot/shared` `sanitizeCsvCell` and `repVisibilityScope`-aware filters.
  - Legacy `POST /api/v1/leads/import`: drains request stream before returning `400` on oversized uploads (zero `ECONNRESET`).
- **`CompanyService`, `ContactService`, `DealService`, `ActivityService`:** `isSafeHttpUrl` validation on `Company.website`, `normalizedName`/`fullName`, `BadRequestError` on invalid phone, `deletedById` tracking, `mapUniqueViolation` (`P2002` → `409`), `DealService` zero-hardcoded currency conversion (`defaultCurrency` + `OrganizationCurrencyRate` + `decimal.js` + `DealStageHistory`), `ActivityService` `authorId` + `lastActivityAt` propagation.

### GraphQL, Codegen & Frontend (`apps/api/src/graphql`, `apps/web/src`)

- Added tenant-scoped `leadOwnershipHistoryByLeadLoader` in `apps/api/src/graphql/dataloaders.ts` (zero N+1 on `Lead.ownershipHistory`).
- Updated `phase2.typeDefs.ts`, `phase2.resolvers.ts`, `schema.graphql`, `phase2-crm.graphql`, and `generated.ts` with `LeadScoreTier`, `fullName`, `jobTitle`, `existingCompanyId`/`existingContactId`, `Deal` financial fields, and `Contact.company`.
- Hardened `/leads` (generated hooks instead of inline `gql`, live `/import/config` limits, cross-page `rowResolutions`, accurate Step 4 counts, `scoreTier` + `tags` badges, `<Link>` SPA navigation, end-of-day `createdBefore`, local/E.164 phone input, server error extraction).
- Upgraded `/leads/[id]` (back link, `scoreTier`, ownership history reasons, converted entity links, full **Convert to Deal** modal with editable title/value/currency/date, open-stage dropdown, and Company/Contact match suggestions).
- Minimal targeted fixes: `/contacts` reads `contact.company?.name`, `/companies` validates URLs with `isSafeHttpUrl`, `/deals` defaults currency from `OrganizationSettings.defaultCurrency`.

---

## Live Free-Tier Production & Demo Experience (Synced from `origin/main` `eeb8d12`)

- **Free-Tier Stack (`docs/operations/vercel-render-deployment.md`):** Vercel Hobby (`apps/web`), Render Free Web Service (`apps/api`, `512 MB` RAM, `NODE_VERSION=20`, `NODE_OPTIONS=--max-old-space-size=384`), Neon Free PostgreSQL (direct unpooled URL, `DATABASE_POOL_MAX=5`), private Backblaze B2 (`S3_FORCE_PATH_STYLE=false`), Brevo Free SMTP (`smtp-relay.brevo.com:587`), single-node fallback (`REDIS_REQUIRED=false`), `AI_PROVIDER=disabled`, `CRON_ENABLED=false`, and `cron-job.org` keep-alive targeting `GET`/`HEAD /health/live` (zero DB/Redis wakeups).
- **Same-Origin Proxy & Auth Boundary:** `apps/web/next.config.ts` rewrites `/api/v1/:path*`, `/graphql`, and `/health/:path*` to `API_PROXY_TARGET` (inlining `NEXT_PUBLIC_API_URL=""` when unset) so host-only cookies (`bp_refresh_token`, `bp_has_session`) remain first-party on `*.vercel.app`; `apps/web/src/middleware.ts` excludes proxied paths from its matcher; Socket.IO connects directly via `NEXT_PUBLIC_SOCKET_URL`.
- **Render Build & Boot Hardening (`render.yaml`, `bb85cb0`, `d4ff0c2`):** `mkdir -p "$HOME/bin"` before `corepack enable --install-directory "$HOME/bin"`, pinned `NODE_VERSION=20`, `@bizpilot/shared` built before `db:seed`, and `startCommand` runs `prisma migrate deploy`, idempotent `seed.ts`, and `node apps/api/dist/index.js`.
- **Storage, Logging & Secret Hygiene (`62a5a34`, `657d26f`, `bbe5fbd`, `6c70941`):** Backblaze B2 checksum compatibility in `apps/api/src/infrastructure/storage/s3-storage.service.ts`, trailing-slash normalization in `apps/api/src/config/env.ts`, `/health/live` log suppression in `apps/api/src/app.ts`, organized root/API/web `.env.example` templates, and `.gitignore` protection for `apps/api/.env.render` and `apps/web/.env.vercel`.
- **Demo Workspace & Public UI (`cb527a8`, `3f0ec13`, `dcda4dc`, `f08dd80`, `3f6a8c8`, `eeb8d12`):** Idempotent 3-role demo seed (`packages/database/src/bootstrap/demo-seed.ts`, toggled via `DISABLE_DEMO_SEED` / `SEED_DEMO_PASSWORD`), Quick Test Login panel on `/login` (toggled via `NEXT_PUBLIC_ENABLE_DEMO_LOGIN` / `NEXT_PUBLIC_DEMO_PASSWORD`), shared public navbar across `/`, `/login`, and `/register`, BizPilot CRM landing page on `/`, integration tests for demo seed + 3-role auth, and SVG favicon + Apple touch icon.

---

## Phase 3 Deliverables Summary

### Database, Migrations & Shared Contracts (`packages/database`, `packages/shared`)

- Added `SavedViewEntityType` enum (`LEAD`, `CONTACT`, `COMPANY`, `DEAL`, `TASK`), `Attachment`, and `SavedView` models in `packages/database/prisma/crm.prisma` (with relations in `organization.prisma` and `user.prisma`), re-exported from `packages/database/src/index.ts`.
- Applied two forward-only migrations:
  - `20261220160723_phase_3_attachments_saved_views_search`: creates `SavedViewEntityType`, `Attachment`, `SavedView`, foreign keys, composite indexes, and partial `gin_trgm_ops` indexes (`WHERE "deletedAt" IS NULL`) on `Lead("fullName")`, `Contact("fullName")`, and `Company("domain")` (complementing existing Phase 2 trigram indexes).
  - `20261221153333_phase_3_saved_view_presets_unique_index`: removes stale presets (`Active Customers`, `Recently Active Contacts`), deduplicates existing presets, and creates partial unique index `SavedView_organizationId_entityType_name_preset_key` (`WHERE "isSystemPreset" = true`).
- Added `DEFAULT_SAVED_VIEWS` (**3** supported presets: `TASK:My Overdue Tasks`, `DEAL:At Risk Deals`, `LEAD:Hot Leads`) in `packages/database/src/bootstrap/default-workspace-config.ts`, `SAVED_VIEW_ENTITY_TYPES` in `packages/shared/src/contracts/enums.ts`, and defensive optional chaining in `hasPermission` (`packages/shared/src/security/rbac.ts`).

### Backend — 360° Profiles, DataLoaders & Timeline (`apps/api`)

- Extended `apps/api/src/graphql/dataloaders.ts` with tenant-scoped `{ orgId, id }` loaders: `stageLoader`, `winLossReasonLoader`, `dealsByContactLoader`, `attachmentsByEntityLoader`, `openTasksCountLoader`, and SQL-bounded `firstTimelinePageByEntityLoader` (`ROW_NUMBER() OVER (PARTITION BY k.entity_id ORDER BY a."occurredAt" DESC, a."id" DESC)` + `COUNT(*) OVER (...)`).
- Memoized `resolveActiveAuthContext` per `GraphQLContext` via `WeakMap` in `apps/api/src/graphql/auth-guards.ts` so `company360` / `contact360` share a single live-DB auth check (`<= 12` SQL queries).
- Enforced `getRepVisibilityWhere` (`OWN_ASSIGNED`) across `CompanyService`, `ContactService`, `ActivityService` (including `listTimelineCursor` and strict parent-entity precedence: `deal` owner → `dealId: null` with `lead`/`contact`/`company` owner → unlinked `actorId`), and nested 360° resolvers (`Company360.timeline` & `Contact360.timeline` route through `activityService.listTimelineCursor` when `visibility.ownerId` is set, preserving exact visible `items`, `totalCount`, and `pageInfo`).
- `ActivityService.create` propagates `Deal.companyId`/`Deal.primaryContactId`, updates `lastActivityAt` conditionally (only when `NULL` or `< occurredAt`), and clears `Deal.isAtRisk = false` atomically; `CompanyService.softDelete` rejects deletion with `CONFLICT` (`409`) when open non-deleted `Deal`s exist.

### Backend — Secure Attachments (`/api/v1/attachments`)

- Mounted `createAttachmentRouter` at `/api/v1/attachments` (`POST /`, `GET /:id/download`) with live auth (`createRequireAuth`), `multer.diskStorage` bounded by `env.MAX_ATTACHMENT_BYTES`, and GraphQL `softDeleteAttachment` per ADR-0001.
- Enforces `Permission.ATTACHMENTS_WRITE` on upload, `Permission.ATTACHMENTS_DELETE` + `assertTargetEntitiesAccessible` on soft-delete, `file-type` magic-byte inspection against `ALLOWED_ATTACHMENT_MIME_TYPES` (blocking executables/HTML/SVG), full-file streaming text/CSV scan (16 KB chunks, 32-char overlap) for null bytes and HTML/script markers, stream draining on rejection, S3 cleanup on DB failure, and `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff` on download.
- Resolves `activityId` visibility through the activity's parent entity (`dealId` / `leadId` / `contactId` / `companyId`, falling back to `actorId` only when unlinked) and keeps internal `storageKey` strictly server-side.

### Backend — Global Search (`Ctrl+K`) & Saved Views

- **`GlobalSearchService` (`apps/api/src/modules/search/global-search.service.ts`):** Runs parallel parameterized `$queryRaw` queries inside `SET TRANSACTION READ ONLY` with `set_config('pg_trgm.similarity_threshold', ..., true)`, raw-column `%` and escaped `ILIKE ... ESCAPE '\'` predicates (hitting partial `*_trgm_idx` GIN indexes), `GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE`, `GLOBAL_SEARCH_MIN_SIMILARITY`, RBAC read permissions, and `repVisibilityScope`.
- **`SavedViewService` (`apps/api/src/modules/saved-views/saved-view.service.ts`):** Enforces `Permission.SAVED_VIEWS_SHARE` on both create and update (including editing an already-shared view without `isShared: false`), validates `filtersJson` with strict per-`entityType` Zod schemas, clears `columnsJson` via `Prisma.DbNull`, and uses race-safe `ensureDefaultSavedViews` in `workspace-bootstrap.service.ts` (read-only pre-check skips `DELETE`/`INSERT` writes whenever existing presets exactly match `DEFAULT_SAVED_VIEWS`).
- Added `ALLOWED_ATTACHMENT_MIME_TYPES`, `GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE`, and `GLOBAL_SEARCH_MIN_SIMILARITY` across `apps/api/src/config/env.ts`, `.env.example`, `apps/api/.env.example`, and `turbo.json` (`globalPassThroughEnv`).

### GraphQL, Frontend & ADR (`apps/api/src/graphql`, `apps/web`, `docs/adr`)

- Added `phase3.typeDefs.ts`, `phase3.resolvers.ts`, updated `schema.graphql`, `apps/web/src/graphql/phase3-profiles.graphql`, and regenerated `apps/web/src/graphql/generated.ts`.
- Built `GlobalSearchTrigger` (`apps/web/src/components/crm/global-search-modal.tsx`, mounted in `dashboard-shell.tsx`, non-focus-stealing on mount), `SavedViewsBar` (`saved-views-bar.tsx`, `SAVED_VIEWS_SHARE`-gated share checkbox), `ActivityTimelinePane` (`activity-timeline-pane.tsx`), `AttachmentsPane` (`attachments-pane.tsx`, `ATTACHMENTS_WRITE`/`ATTACHMENTS_DELETE`-gated controls, relative same-origin URLs when `API_PROXY_TARGET` is enabled), upgraded `/contacts` & `/companies`, and built 3-pane 360° profiles at `/contacts/[id]` & `/companies/[id]`.
- Documented architectural decisions and trade-offs in `docs/adr/0003-phase3-profiles-attachments-search.md`.

### Phase 3 Merge, Sync & Post-Audit Hardening Commits (`phase-3-profiles-search`)

| Commit    | Summary                                                                                                                                              |
| :-------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| `5e2eec8` | Merged PR #7 (`feat/phase-3-profiles-search` incl. `bfacf35`, `ab490a5`, `1e6ea0e`, `63cef64`, `b8fda9f`).                                           |
| `66ed3b0` | Merged `origin/main` (`eeb8d12`) deployment configs; resolved `.env.example` preserving all keys.                                                    |
| `6d19314` | Enforced Deal parent-entity precedence in `buildActivityVisibilityWhere` and accurate `OWN_ASSIGNED` timeline counts on `Company360` / `Contact360`. |
| `03f3ce0` | Blocked editing existing shared `SavedView` records without `Permission.SAVED_VIEWS_SHARE`.                                                          |
| `2a8d49c` | Skipped default preset `DELETE`/`INSERT` writes in `ensureDefaultSavedViews` when org presets match.                                                 |
| `50a6561` | Aligned `apps/api/.env.example` Phase 3 defaults and updated `progress.md` (pushed to `origin`).                                                     |

---

## Phase 4 Deliverables Summary

### Database, Schema & Real-Time Bus (`packages/database`, `apps/api`)

- Added `NotificationType` enum and `Notification` model in `packages/database/prisma/user.prisma` (with `Organization` and `User` relations and composite index `(organizationId, recipientId, isRead, createdAt DESC)`), applied migration `20261222192624_phase_4_kanban_notifications`, and re-exported from `packages/database/src/index.ts`.
- Upgraded `RealtimeEventBus` (`apps/api/src/realtime/event-bus.ts`) with typed `attach(io)` and `emitToRoom(...)` wired into `apps/api/src/app.ts` and `apps/api/src/index.ts`.
- Implemented `NotificationService` (`apps/api/src/modules/notifications/notification.service.ts`) for transactional persistence, post-commit `notification:new` + `notification:unread_count` Socket.IO emits, cursor pagination, `markRead`, and `markAllRead`.
- Extended `DealService` (`apps/api/src/modules/deals/deal.service.ts`) with `pipelineBoard`, `stageDeals`, `getStageHistory`, and transactional `moveDealStage` (`SELECT ... FOR UPDATE`, `VERSION_CONFLICT`, `Decimal` gap positioning & `0.0001` rebalance, mandatory `WON`/`LOST` `WinLossReason`, `DEALS_REOPEN` permission + `DEAL_STAGE_ROLLED_BACK` audit, `DealStageHistory`, `STAGE_CHANGE` `Activity`, `PROSPECT` → `ACTIVE_CUSTOMER` transition, `DEAL_WON` notification, and post-commit `deal:created`/`deal:moved`/`deal:updated`/`deal:deleted` Socket.IO emits).
- Added `dealStageHistoryByDealLoader` (`apps/api/src/graphql/dataloaders.ts`), `phase4TypeDefs`, and `phase4Resolvers` (with raw `parent.id` passed to `attachmentsByEntityLoader` and `firstTimelinePageByEntityLoader` on `Deal`).

### Frontend & Verification (`apps/web`, `tests/e2e`)

- Added `apps/web/src/graphql/phase4-pipeline.graphql` and regenerated `apps/web/src/graphql/generated.ts`.
- Built `/pipeline` (`@dnd-kit` Kanban board with sticky totals/weighted headers, per-column cursor pagination, optimistic moves with `VERSION_CONFLICT` rollback, accessible card stage-move menu, and `WinLossModal`), `/deals/[id]` (Deal Workspace with stage bar, metadata, Timeline, Attachments, and Stage History tabs), and `NotificationBell` in `DashboardShell` with live Socket.IO badge, toast alerts, unread filter, and reconnect reconciliation.
- Verified with `phase4-kanban-notifications.test.ts` (`5/5` passing), full `@bizpilot/api` + `@bizpilot/shared` + `@bizpilot/database` + `@bizpilot/web` lint/typecheck/build/test suites, and 2-browser Playwright E2E `tests/e2e/phase4-pipeline.spec.ts` (`1/1` passing).

---

## Phase 5 Deliverables Summary

### Database, Schema & Background Jobs (`packages/database`, `apps/api`)

- Added `RoutingStrategy`, `QuotaScope`, `QuotaPeriodType`, `TaskType`, `TaskPriority`, `TaskStatus`, `EmailOutboxStatus` enums and `RoutingRule`, `Task`, `EmailOutbox`, `SalesQuota` models across `organization.prisma`, `user.prisma`, `crm.prisma`, and `jobs.prisma`; applied migration `20261223063946_phase_5_routing_tasks_quotas` and re-exported from `packages/database/src/index.ts`.
- Implemented `RoutingService` (`apps/api/src/modules/routing/routing.service.ts`) with `SELECT ... FOR UPDATE` row-locked `ROUND_ROBIN` and `LEAST_ACTIVE_LOAD` lead assignment, `maxActiveLeads` enforcement, `fallbackManagerId` + `ROUTING_ATTENTION` Manager alerts, `toggleMyAvailability`, and `reassignLeadOwner`, wired into `LeadService.createLead` (`autoAssign`).
- Implemented `TaskService` (`apps/api/src/modules/tasks/task.service.ts`) with timezone-aware `OVERDUE`/`DUE_TODAY`/`UPCOMING`/`COMPLETED` buckets, optimistic `version` locking, soft-delete Recycle Bin adapter (`recycle-bin.adapters.ts`), offboarding Task reassignment (`phase2-hooks.ts`), and transactional `completeTask` cascade (`TASK_COMPLETED` `Activity`, `lastActivityAt` refresh, and `Deal.isAtRisk` reset).
- Implemented `EmailOutboxService` (`apps/api/src/infrastructure/email/outbox.service.ts`) with `FOR UPDATE SKIP LOCKED` batch claiming and exponential backoff retries (`2^attempts * 60s` → `DEAD_LETTER`), plus advisory-locked `task-reminders.job.ts` and `email-outbox.job.ts` registered in `apps/api/src/index.ts`.
- Implemented `QuotaService` (`apps/api/src/modules/quotas/quota.service.ts`) with `Decimal` multi-currency base calculations, `expectedPacePercent`, `attainmentPercent`, `remainingGapBase`, `quotaLeaderboard`, `myQuotaProgress`, and post-commit `quota:updated` Socket.IO emits from `DealService` and `QuotaService`.
- Added `phase5TypeDefs` and `phase5Resolvers` (`apps/api/src/graphql/`).

### Frontend & Verification (`apps/web`, `apps/api/src/__tests__`)

- Added `apps/web/src/graphql/phase5-operations.graphql` and regenerated `apps/web/src/graphql/generated.ts`.
- Built `/settings/routing` (rule builder, source match conditions, eligible rep checklist, fallback manager, and personal routing availability toggle), `/tasks` (Overdue/Due Today/Upcoming/Completed tabs, task scheduling modal, completion note modal, and Recycle Bin delete), `/quotas` (target editor, live Socket.IO progress bars, pace badges, and Team Leaderboard), and the `My Sales Quota Progress` card on `/dashboard`.
- Verified with `phase5-routing-tasks-quotas.test.ts` (`8/8` passing: 50-way concurrent Round-Robin fairness, concurrent advisory-locked reminder deduplication + completion cascade, `EmailOutbox` retry backoff + stuck `PROCESSING` reclaim, live quota attainment + reopen rollback, `openTasksCount` + lead conversion `Task`/`Attachment` carryover, overdue task prioritization + idle log skipping, concurrent `TEAM` quota uniqueness, and missing FX rate rejection) and `@bizpilot/api` + `@bizpilot/web` `lint`/`typecheck`/`build`.

---

### Phase 4 & 5 Hardening Fixes (`phase-4-kanban-notifications/utsho`)

| Commit    | Summary                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| :-------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `3ab361a` | Moved `organizationSettings` + phone normalization outside `createLead`'s `$transaction`, added `{ maxWait: 20_000, timeout: 20_000 }`, and returned full `RoutingRule` from `SELECT * ... FOR UPDATE` to eliminate `P2028` timeouts under 50-way concurrent Round-Robin arrivals.                                                                                                                                                                                                                                                                    |
| `6186230` | Blocked direct `stageId`/`status` changes in `DealService.update` (enforcing `moveDealStage` invariants), emitted `quota:updated` when editing or leaving `WON`, allowed closed-stage reordering without requiring `winLossReasonId`, linked `/deals` titles to `/deals/[id]`, and memoized `WinLossModal` `reasons` for clean `useEffect` deps.                                                                                                                                                                                                      |
| `40bf338` | Updated `openTasksCountLoader` to query Phase 5 `Task` (`PENDING`/`IN_PROGRESS`, `deletedAt: null`) and migrated Lead `Task` and `Attachment` rows inside `convertLeadToDeal`.                                                                                                                                                                                                                                                                                                                                                                        |
| `d12c24d` | Added forward-only migration `20261223075220_phase_5_hardening_quota_unique_outbox_lease` (`EmailOutbox.processingStartedAt` lease column/index + partial unique index `SalesQuota_org_team_period_key` `WHERE "scope" = 'TEAM'`), prioritized overdue/due-soon tasks (`dueAt` bound + `orderBy: asc`), skipped idle `jobExecutionLog` writes, respected `User.notificationPrefsJson`, added stuck `PROCESSING` outbox reclaim, retried concurrent `TEAM` quota `P2002` races, rejected missing FX rates, and sorted leaderboards with `Decimal.cmp`. |
| `8d54cf9` | Added strict `parseDefaultPhoneCountry` helper for `createLead` pre-transaction phone parsing and aligned the `convertLeadToDeal` test selection set with `contactId`/`companyId`.                                                                                                                                                                                                                                                                                                                                                                    |

---

## Phase 6 Deliverables Summary

### Database, Schema & Forward-Only Migration (`packages/database`)

- Added `QuotationStatus` and `DuplicatePolicy` enums plus `CatalogItem`, `Quotation` (nullable `companyId`/`contactId` aligned with `Deal`), `QuotationLineItem`, and `WebLeadForm` (AES-256-GCM encrypted secret columns + preview) across `crm.prisma`, `organization.prisma`, and `user.prisma`; re-exported from `packages/database/src/index.ts`.
- Applied forward-only migration `20261223081612_phase_6_catalog_quotations_web_to_lead` with manually appended raw SQL partial unique index `CatalogItem_organizationId_sku_active_key` (`WHERE "deletedAt" IS NULL`).
- Fixed pre-existing PostgreSQL enum cast in `packages/database/src/sequences.ts` (`${sequenceType}::"SequenceType"`).

### Backend — Catalog, Quotations, PDF Engine & Web-to-Lead (`apps/api`)

- **`CatalogService` & `QuotationService` (`apps/api/src/modules/catalog-quotations/`):** CRUD + soft-delete (`CATALOG_MANAGE`), atomic sequential `QT-YYYY-NNNN` numbering via `nextOrgSequence`, catalog item snapshotting, `decimal.js` totals & multi-currency `grandTotalBase`, dual discount caps (`maxDiscountPercent` + `rolePoliciesJson`, auditing `QUOTATION_DISCOUNT_OVERRIDDEN` on Manager/Admin override), `reviseQuotation` (`v+1`), optional `syncDealAmount` (incrementing `Deal.version` + emitting post-commit `deal:updated` / `quota:updated`), public share tokens (`SENT` → `VIEWED`), and `CATALOG_ITEM` + `QUOTATION` adapters in `recycle-bin.adapters.ts`.
- **`PdfEngineService` (`apps/api/src/infrastructure/pdf/pdf-engine.service.ts`):** `pdfmake` 0.2.23 pure data nodes (XSS/injection immune), built-in `Helvetica` font descriptors (low RAM for Render Free), private S3 PNG/JPEG logo embedding (graceful WebP skip, zero external URLs), and `PdfRenderSemaphore` (`PDF_MAX_CONCURRENT_RENDERS` / `PDF_RENDER_TIMEOUT_MS` returning `503 Retry-After`).
- **`WebLeadFormService` & `WebLeadIngestionService` (`apps/api/src/modules/web-to-lead/`):** AES-256-GCM encrypted webhook secret management with one-time reveal & rotation (`WEBFORMS_MANAGE`), HTML stripping (`sanitize-html`), pre-transaction `OrganizationSettings` + email/E.164 phone normalization, `{ maxWait: 20_000, timeout: 20_000 }` routing transaction safety, `duplicatePolicy` (`ATTACH_NOTE_AND_NOTIFY` | `CREATE_NEW_LEAD`), silent honeypot drop, per-form CORS without credentials, rate limiting (`RATE_LIMIT_PUBLIC_LEAD_*`, works with `REDIS_REQUIRED=false`), `rawBody` HMAC-SHA256 verification (±300s replay window), and Phase 7 `LeadScoringHook` seam.
- Added `phase6TypeDefs`, `phase6Resolvers`, `quotationLineItemsByQuotationLoader`, REST routes (`GET /api/v1/quotations/:id/pdf`, `GET /api/v1/public/quotations/:shareToken/pdf`, `GET /api/v1/public/web-to-lead/:publicKey/schema`, `POST /api/v1/public/web-to-lead/:publicKey`, `POST /api/v1/webhooks/leads/:publicKey`).

### Frontend (`apps/web`)

- Added `apps/web/src/graphql/phase6-catalog-quotes-forms.graphql` and regenerated `schema.graphql` + `generated.ts` with zero drift.
- Built `/catalog`, Deal Workspace Quotations tab (`DealQuotationsTab` with `503 Retry-After` toast handling, PDF download, share link, revisions, status changes) + compound `QuotationBuilderModal` (live `decimal.js` preview via `@bizpilot/shared`), `/settings/web-forms` (Form Builder, embed snippet modal, one-time secret modal), and responsive accessible hosted form `/forms/[publicKey]`.

---

## Phase 7 Deliverables Summary

### Database, Schema & Forward-Only Migration (`packages/database`, `packages/shared`)

- Added `AiSummaryEntityType`, `AiFeature`, and `AiUsageStatus` enums plus `AISummaryCache` (unique `(organizationId, entityType, entityId)`) and `AiUsageLog` (index `(organizationId, userId, createdAt DESC)`) across `crm.prisma`, `jobs.prisma`, `organization.prisma`, and `user.prisma`; re-exported from `packages/database/src/index.ts`.
- Added `AI_SUMMARY_ENTITY_TYPES`, `AI_FEATURES`, `AI_USAGE_STATUSES`, `EMAIL_DRAFT_INTENTS`, and `EMAIL_DRAFT_TONES` in `packages/shared/src/contracts/enums.ts`.
- Applied forward-only migration `20261223083936_phase_7_intelligence_ai_copilot` (13/13 total, empty `migrate diff` on both fresh and 12→13 upgrade DBs).

### Backend — Weighted Lead Scoring, Stale Deal Risk & AI Copilot (`apps/api`)

- **`LeadScoringService` (`apps/api/src/modules/scoring-risk/lead-scoring.service.ts`):** Pure deterministic rule evaluator clamping scores `[0, 100]`, assigning `HOT`/`WARM`/`COLD` from `OrganizationSettings`, persisting explainable `scoreBreakdownJson`, implementing Phase 6's `LeadScoringHook` seam in `app.ts`, triggering on lead create/merge/update & activity logging, and supporting chunked `recalculateOrganizationLeadScores` (`SCORING_MANAGE`).
- **`StaleDealRiskService` & `stale-deals.job.ts`:** Advisory-locked (`'job:stale-deals'`) daily cron evaluating open deals against `staleDealInactivityDays` & `COALESCE(stage.staleDaysOverride, staleDealStageDays)`, stamping `riskAlertSentAt` atomically once per episode (`WHERE riskAlertSentAt IS NULL`), sending deduped `DEAL_AT_RISK` notifications, emitting `deal:risk_updated` to pipeline & deal rooms, and skipping idle `jobExecutionLog` writes. Fixed pre-existing `riskAlertSentAt: null` reset bug across `ActivityService`, `TaskService`, and `DealService`.
- **Production AI Gateway (`apps/api/src/infrastructure/ai/`):** Real `GeminiAdapter` (`@google/genai`) and `OpenAIAdapter` (`openai`) accepting `{ apiKey, model }` via constructor (BYOK-ready), `AiGatewayService` with `AI_PROVIDER=disabled` `503` guard, Redis/in-memory sliding-window per-user rate limiter (`429`), `AiCircuitBreaker` (`503` + `HALF_OPEN` recovery), `AbortController` timeout, `<untrusted_crm_history>` delimiter escaping, strict Zod output validation, and post-call `AiUsageLog` persistence.
- **`AiCopilotService` (`apps/api/src/modules/ai-copilot/`):** `draftSalesEmail` (`AI_USE`), outbox-backed `sendSalesEmail` (`EmailOutbox` + `EMAIL` `Activity` + risk reset atomically inside `$transaction`), cached `summarizeInteractions` (`AISummaryCache` hit when `sourceLastActivityAt >= entity.lastActivityAt`), and `createTaskFromAiAction`.
- Added `phase7TypeDefs`, `phase7Resolvers`, and extended `Lead` with `scoreBreakdownJson`.

### Frontend (`apps/web`) & ADR

- Added `apps/web/src/graphql/phase7-intelligence.graphql`, `scoreBreakdownJson` on Lead queries, `contact.email` on Deal workspace, and regenerated `schema.graphql` + `generated.ts` with zero drift.
- Built `/settings/scoring` (rule builder CRUD, `Hot`/`Warm` thresholds, stale-deal threshold link, **Recalculate All Leads**), `ScoreBreakdownPopover` (Radix Popover on `/leads` & `/leads/[id]`), Kanban `SavedViewsBar` (`entityType="DEAL"`) wired for **"At Risk Deals"** + `atRiskReason` tooltip + live `deal:risk_updated` sync, compound `DraftEmailModal`, and `InteractionSummaryCard` with 1-click **Convert to Task** across `/leads/[id]`, `/contacts/[id]`, and `/deals/[id]`.
- Documented decisions in `docs/adr/0004-phase7-scoring-risk-ai-gateway.md`.

---

## Phase 8A Deliverables Summary

### Database, Schema & Forward-Only Migration (`packages/database`)

- Added `EmailEngagementEventType` enum (`OPEN`, `CLICK`) and 4 models (`EmailTemplate`, `EmailMessage`, `TrackedLink`, `EmailEngagementEvent`) across `crm.prisma`, `organization.prisma`, and `user.prisma`; re-exported from `packages/database/src/index.ts`.
- Applied forward-only migration `20261223092103_phase_8a_email_templates_tracking` (migration #14). Reused existing `Company.{lifecycleStatus,contractStartDate,contractEndDate,expectedRenewalAmount,renewalAlertTierSent}`, `Deal.sourceDealId`, `EmailOutbox.emailMessageId`, `OrganizationSettings.renewalAlertLeadDaysJson`, `EMAIL_ENGAGEMENT`, `EMAIL_OPENED`/`EMAIL_CLICKED`/`CONTRACT_RENEWAL`, and `RENEWAL_ALERT_CRON`.

### Backend — Feature 13 (Email Templates & Tracking) & Feature 14 (Renewals & Lifecycle)

- **`EmailTemplateService` & `EmailTrackingService` (`apps/api/src/modules/email-engagement/`):** Org-scoped CRUD + soft-delete (`EMAIL_TEMPLATE` registered in `recycle-bin.adapters.ts`), `renderSafeTemplate()` + `sanitizeEmailBodyHtml()` invoked **before** 1x1 open pixel injection & link rewriting (`&amp;` preserved cleanly).
- **REST Tracking (`GET /api/v1/track/open/:token.gif` & `GET /api/v1/track/click/:token`):** Rate-limited (`REDIS_REQUIRED=false` compatible), token format pre-validation, valid **43-byte GIF89a** with `Cache-Control: no-store`, `< 10s` / scanner UA bot flagging (`isSuspectedBot = true`), atomic 15-minute `lastNotifiedAt` notification debounce, `EMAIL_ENGAGEMENT` timeline entries, `LeadScoringService` hook, live Socket.IO buyer alerts, and DB-only `302` click redirect (`404` on unknown/tampered tokens).
- **`RenewalService` & `renewal-alerts.job.ts` (`apps/api/src/modules/renewals/`, `apps/api/src/jobs/`):** `upcomingRenewals`, `updateCompanyLifecycle` (resets `renewalAlertTierSent = null` on end-date/status change), `createRenewalDeal` (links `sourceDealId`, `Company`, `Contact`, `decimal.js` `baseAmount` with org FX rate, `SYSTEM` `Activity`, `AuditLog`, post-commit `deal:created` Socket.IO event), and advisory-locked daily tiered cron (`'job:renewal-alerts'`, skips idle `jobExecutionLog` writes on zero alerts).
- Upgraded `AiCopilotService.sendSalesEmail` to support templates, tracked quotation PDF links, open pixel toggle, `EmailMessage`/`TrackedLink` persistence, and `EmailOutboxService` dispatch timestamp sync.

### Frontend (`apps/web`)

- Added `apps/web/src/graphql/phase8a-email-renewals.graphql`, extended `phase3-profiles.graphql` (`metadataJson` & Company lifecycle fields) & `phase7-intelligence.graphql` (`sendSalesEmail` return fields), and regenerated `schema.graphql` + `generated.ts` with zero drift.
- Built `/email-templates` + `EmailTemplateEditorModal` (Radix `DropdownMenu` keyboard-usable merge-tag inserter + live preview), added `Email Templates` nav item in `DashboardShell`, refactored `DraftEmailModal` into a compound Email Composer (`TemplatePicker`, `DraftControls`, `TrackedLinksSection`, `DraftPreviewEditor`, `DraftActions`), added `EMAIL_ENGAGEMENT` badges to `ActivityTimelinePane`, and built `ContractRenewalCard`, `CreateRenewalDealModal`, and `UpcomingRenewalsWidget` mounted on `/companies/[id]` and `/dashboard`.

---

## Phase 8B Deliverables Summary

### Database, Schema & Forward-Only Migration (`packages/database`)

- Added `ActivityMention` model (`organizationId`, `activityId` FK `ON DELETE CASCADE`, `mentionedUserId` FK `ON DELETE CASCADE`, unique `(activityId, mentionedUserId)`, descending index `(organizationId, mentionedUserId, createdAt DESC)`) plus analytics supporting indexes on `Deal`, `DealStageHistory`, and `Lead`.
- Applied forward-only migration `20261223094053_phase_8b_deal_mentions_analytics` (15/15 total, empty `migrate diff`) and re-exported `ActivityMention` from `packages/database/src/index.ts`.

### Backend — Live Deal Presence, Validated `@mentions` & Executive Analytics (`apps/api`)

- **Deal Presence (`apps/api/src/realtime/`):** Upgraded `presence.service.ts` with `RedisPresenceService` (Redis hash + reverse socket index + 1h TTL) alongside `InMemoryPresenceService` (`REDIS_REQUIRED=false`) via `createPresenceService`; added `authorizeDealRoomJoin` in `room-authorizer.ts` verifying UUID, `DEALS_READ`, tenant deal existence, and `repVisibilityScope`; wired `deal:join`, `deal:leave`, and `disconnect` cleanup in `socket-server.ts` broadcasting deduplicated `deal:presence_sync`.
- **Validated `@mentions` (`apps/api/src/modules/activities/`):** Added `mention.helper.ts` parsing `@[Name](uuid)` tokens, validating strictly against `ACTIVE` same-org users, skipping self-mentions for notifications, inserting `ActivityMention` with `skipDuplicates: true`, and creating `MENTION` `Notification` rows with deep links (`/deals/:dealId?activity=:activityId`) only for newly added mentions across both `ActivityService.create` and `updateNote`, emitting post-commit via `NotificationService.emitPostCommit`.
- **CTE Analytics & Exports (`apps/api/src/modules/analytics/`, `apps/api/src/infrastructure/pdf/pdf-engine.service.ts`):** Implemented `AnalyticsService` with parameterized PostgreSQL CTEs (`Prisma.sql`), `decimal.js` (`ROUND_HALF_UP`), strict `baseAmount` currency isolation (falling back to `COALESCE(amount, value)` only when `currency = defaultCurrency`, reporting `excludedUnconvertedCount`), empty-set safe `AVG`/`PERCENTILE_CONT(0.5)`/denominators, `OrganizationSettings.timezone` boundaries, GraphQL `salesAnalyticsDashboard(filter)` (`ANALYTICS_READ`), and REST `GET /api/v1/reports/export?format=csv|pdf` (`REPORTS_EXPORT`) streaming `sanitizeCsvCell`-protected CSV or Semaphore-bounded SSRF-safe `pdfmake` Executive PDF.

### Frontend (`apps/web`) & Carry-Over Closure

- Added `apps/web/src/graphql/phase8b-collab-analytics.graphql`, regenerated `schema.graphql` and `generated.ts` with zero drift.
- Built `PresenceAvatarStack` (high-contrast initials avatars + tooltips + live indicator) and keyboard-navigable `MentionComposerTextarea` (`role="listbox"`, `aria-activedescendant`, `ArrowUp`/`ArrowDown`/`Enter`/`Escape`); integrated into `ActivityTimelinePane` (with safe JSX `@Name` mention chips and smooth-scroll `?activity=<id>` highlight) and `/deals/[id]` (with `<Suspense>`-wrapped `useSearchParams()`).
- Built `/analytics` (date presets/custom range, rep/stage/source filters, KPI strip, cycle velocity pill, dynamically loaded Recharts grid via `next/dynamic` `ssr: false`, unconverted currency warning banner, same-origin Export CSV/PDF actions with `503 Retry-After` handling) and added `Analytics` nav item in `DashboardShell` gated by `ANALYTICS_READ`.
- Closed carry-over: wired `SavedViewsBar` (`entityType={SavedViewEntityType.Lead}`) onto `/leads` (`SavedViewsBar` was already wired on `/pipeline`).

---

## Forward-Compatible Extension Hooks Status

| Hook / Registry                                         | Registration Location                                            | Current Status                                                                                             |
| :------------------------------------------------------ | :--------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| `PortfolioReassignmentRegistry`                         | `apps/api/src/modules/organizations/phase2-hooks.ts`             | Registered (`leads` + `deals` ownership reassignment inside `deactivateUser`'s `$transaction`).            |
| `StageDealMigrationRegistry` (`StageDealMigrationHook`) | `apps/api/src/modules/organizations/phase2-hooks.ts`             | Registered (active Deal count + stage migration with `DealStageHistory` inside `deactivatePipelineStage`). |
| `RecycleBinRegistry` (`RecycleBinAdapter`)              | `apps/api/src/modules/audit-recycle/recycle-bin.adapters.ts`     | Registered (`LEAD`, `CONTACT`, `COMPANY`, `DEAL`, `TASK`, `CATALOG_ITEM`, `QUOTATION`, `EMAIL_TEMPLATE`).  |
| `LeadScoringHook`                                       | `apps/api/src/modules/web-to-lead/web-lead-ingestion.service.ts` | **Wired** to `LeadScoringService` in `apps/api/src/app.ts` for atomic inbound web-to-lead scoring.         |

> **Note (`Attachment`):** Per ADR-0003, no `RecycleBinAdapter` is registered for `Attachment` because `RecycleBinEntityType` is scoped to primary CRM entities. Automated S3-first purging of aged soft-deleted `Attachment` objects (30-day default retention) and expired `CsvImportJob` artifacts via `CLEANUP_CRON` (`'job:cleanup'`) is now **implemented and tested in Phase 9** (`apps/api/src/jobs/cleanup.job.ts`).

---

## Latest Verification Results (Local Isolated Docker DB, No Browsers)

- **Prisma Validate, Generate, Deploy & Diff:** **15 / 15** forward-only migrations applied cleanly (`prisma validate` exit `0`, `db:generate` Prisma `6.19.3` exit `0`, `prisma migrate diff` empty on fresh `15/15` DB):
  1. `000000000000_init_extensions`
  2. `20261216152929_phase_1_auth_tenancy_governance`
  3. `20261218093931_phase2_crm_indexes`
  4. `20261218164849_phase_2_schema_histories_imports`
  5. `20261218235900_add_csv_error_report_storage_key`
  6. `20261219132500_phase_2_hardening_and_indexes`
  7. `20261220160723_phase_3_attachments_saved_views_search`
  8. `20261221153333_phase_3_saved_view_presets_unique_index`
  9. `20261222192624_phase_4_kanban_notifications`
  10. `20261223063946_phase_5_routing_tasks_quotas`
  11. `20261223075220_phase_5_hardening_quota_unique_outbox_lease`
  12. `20261223081612_phase_6_catalog_quotations_web_to_lead`
  13. `20261223083936_phase_7_intelligence_ai_copilot`
  14. `20261223092103_phase_8a_email_templates_tracking`
  15. `20261223094053_phase_8b_deal_mentions_analytics`
- **Automated Checks (`NODE_OPTIONS` unset on production build, synthetic `API_PROXY_TARGET` & `NEXT_PUBLIC_SOCKET_URL`, unset `NEXT_PUBLIC_API_URL`):**
  - `pnpm format:check`: exit `0`
  - `graphql:schema` & `codegen`: exit `0` (zero drift)
  - `@bizpilot/shared:test`: **14 / 14** (`1/1` file)
  - `@bizpilot/database:test`: **9 / 9** (`1/1` file)
  - `@bizpilot/database:test:integration`: **4 / 4** (`1/1` file)
  - `@bizpilot/api:test`: **82 / 82** (`21/21` files, exit `0`, incl. `phase8b-deal-collaboration.test.ts` **4/4**, `phase8b-analytics.test.ts` **2/2**, `phase8a-email-tracking.test.ts` **2/2**, `phase8a-renewals.test.ts` **2/2**)
  - `@bizpilot/api:typecheck` & `@bizpilot/api:lint`: exit `0`
  - `@bizpilot/web:test`: `0` test files (`--passWithNoTests`, exit `0`)
  - `@bizpilot/web:typecheck` & `@bizpilot/web:lint`: exit `0`
  - `NODE_ENV=production pnpm turbo build --force --ui=stream`: **5 / 5** tasks passed (`1m1.756s`, **30** static/dynamic routes compiled including `/analytics`, Middleware `35 kB`).

---

## Known Deferred Items

- **`CLEANUP_CRON` S3/B2 Purge Lifecycle:** **Completed in Phase 9** (`apps/api/src/jobs/cleanup.job.ts`, S3-first purge for expired `CsvImportJob` artifacts and aged soft-deleted `Attachment` objects, plus expired auth tokens).
- **`migration_lock.toml` cleanup & minor non-blocking UI polish:** Tasks Create modal entity-link inputs and `TASK` restore parent/assignee checks remain optional future enhancements.

---

## Phase 9 Completion & Release Sign-Off

- **Phase 9 Deliverables Implemented:**
  - `apps/api/src/jobs/cleanup.job.ts` registered in `apps/api/src/index.ts` (`CLEANUP_CRON`, pinned advisory lock `'job:cleanup'`, idle log skipping, S3-first purge for `CsvImportJob` and `Attachment`).
  - Full Prometheus metrics (`apps/api/src/infrastructure/metrics.ts`, `apps/api/src/graphql/plugins/metrics.plugin.ts`, Socket.IO gauges, `EmailOutbox` gauges, `JobScheduler` counters, AI latency/token counters) gated by `METRICS_BEARER_TOKEN`.
  - Graceful `SIGTERM` shutdown drill & OWASP/multi-tenant/CSP/CSRF/open-redirect regression suites (`phase9-cleanup-job.test.ts`, `phase9-observability-shutdown.test.ts`, `phase9-security-owasp.test.ts`).
  - WCAG AA & Web Interface Guidelines polish (strict API CSP in production, `Content-Disposition` filename sanitization, mobile nav focus rings, `global-search-modal` `focus-within` + `overscroll-contain`, `prefers-reduced-motion` guard, `touch-action: manipulation`, explicit `transition-[width]`).
  - 3-role Playwright E2E suites (`tests/e2e/admin-journey.spec.ts`, `manager-journey.spec.ts`, `rep-collaboration-journey.spec.ts`, `helpers/e2e-utils.ts`) and `k6` load/stress benchmark suite (`tests/load/*.k6.js`, `tests/load/README.md`).
  - Operations & Disaster Recovery runbook (`docs/operations/DEPLOYMENT.md`) with verified Docker `pg_dump -Fc` (`189.3K`) → `pg_restore` drill (exact match: `15` migrations, `41` base tables, `7` orgs, `7` users, `2` leads; temp DB & dump removed).
  - Hardened `.github/workflows/ci.yml` (`prisma validate`, GraphQL schema/codegen drift gate, multi-stage `docker-builds` job for `apps/api/Dockerfile` and `apps/web/Dockerfile`).
- **Protected Production Files:** Verified zero diff on `render.yaml`, `.gitignore`, `apps/web/next.config.ts`, `apps/web/vercel.json`, and `apps/api/src/infrastructure/storage/s3-storage.service.ts`.
- **Database Schema:** Maintained cleanly at **15/15** forward-only migrations (zero schema changes in Phase 9).

---

## Google Login (OAuth 2.0 + PKCE + OIDC) — Branch `feat-google-oauth-login`

- **Database Schema & Migration (#16):**
  - Added `User.googleSub String? @unique @db.VarChar(255)` in `packages/database/prisma/user.prisma` (`User.passwordHash` was already nullable `String? @db.Text`; `User.normalizedEmail` was already globally `@unique`).
  - Forward-only migration: `packages/database/prisma/migrations/20261224083500_add_google_oauth_login/migration.sql` (16/16 total; prior 15 migrations untouched).
- **Backend (`apps/api`):**
  - Optional env vars in `apps/api/src/config/env.ts` & `turbo.json` (`globalPassThroughEnv`): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` (defaults to `${WEB_PUBLIC_URL}/api/v1/auth/google/callback` for same-origin Vercel → Render rewrite).
  - `apps/api/src/modules/auth/google-oauth.service.ts` (zero new dependencies; uses `jose` v6 JWKS `RS256` verification, PKCE `S256`, `state`, `nonce`, constant-time comparisons, single-use replay store with Redis/in-memory fallback, safe email linking, invite acceptance preserving `?token=` on `invite_email_mismatch`, and atomic new-workspace onboarding with `P2002` `409` safety while preserving onboarding cookie on slug conflict).
  - Routes in `apps/api/src/rest/auth.routes.ts`: `GET /providers` (before `authRateLimiter`), `GET /google`, `GET /google/callback`, `GET /google/onboarding`, `POST /google/complete-signup` (`csrfOrigin`).
  - Timing-safe dummy Argon2 verification in `AuthService.login()` when `user.passwordHash === null`.
  - Redaction paths in `apps/api/src/infrastructure/logger.ts` and `/api/v1/auth/google` query-string redaction in `apps/api/src/app.ts` `pinoHttp` serializer.
  - Integration test suite: `apps/api/src/__tests__/google-oauth.test.ts` (**7 / 7** passing against live isolated Docker PostgreSQL, incl. concurrent `completeSignup` `P2002` → `409` race).
- **Frontend (`apps/web`):**
  - `apps/web/src/lib/use-auth-providers.ts` (module-level deduped provider lookup, hydration-safe).
  - `apps/web/src/components/auth/{google-auth-button.tsx,oauth-error-banner.tsx,google-setup-form.tsx}`.
  - Integrated into `/login`, `/register` (wrapped in `<Suspense>`), and `/accept-invite`, plus new public onboarding route `/auth/google-setup`.
- **Operations Docs:** Added **Section 6. Google OAuth Setup (Optional)** in `docs/operations/DEPLOYMENT.md`.
- **Verification Snapshot (All Green Against Isolated Local Docker Services):**
  - `prisma validate` & `db:generate`: exit `0`
  - Fresh `16/16` temp DB (`bizpilot_oauth_fresh_verify`) & Upgrade `15/15 → 16/16` temp DB (`bizpilot_oauth_upgrade_verify`): `db:deploy` succeeded, `prisma migrate diff` empty (`-- This is an empty migration.`), temp DBs dropped
  - `@bizpilot/shared`, `@bizpilot/database`, `@bizpilot/api`, `@bizpilot/web` `lint` & `typecheck`: exit `0`
  - `@bizpilot/shared:test`: **14 / 14** (`1/1` file)
  - `@bizpilot/database:test`: **9 / 9** (`1/1` file)
  - `@bizpilot/database:test:integration`: **4 / 4** (`1/1` file)
  - `@bizpilot/api:test`: **98 / 98** (`25/25` files, incl. `google-oauth.test.ts` **7 / 7** and `phase7-scoring-risk.test.ts` **3 / 3**)
  - `@bizpilot/web:test`: `0` test files (`--passWithNoTests`, exit `0`)
  - `NODE_ENV=production pnpm turbo build --force --ui=stream`: **5 / 5** tasks passed (**31** routes compiled incl. `/auth/google-setup`, Middleware `35 kB`)
  - `graphql:schema` & `codegen`: exit `0` (zero drift)
