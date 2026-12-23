# BizPilot CRM — Engineering Progress Tracker

- **Active Feature Branch:** `phase-4-kanban-notifications/utsho` (branched from `origin/main` `45246d5`)
- **Completed Phases:** `Phase 0A`, `Phase 0B`, `Phase 1`, `Phase 2`, `Phase 3`, `Phase 4`, `Phase 5` (+ free-tier production deployment & demo experience on `main`)
- **PR Compare URL:** <https://github.com/cyphex-0/crm-platform/compare/main...phase-4-kanban-notifications/utsho>
- **Overall Status:** Phase 4 & Phase 5 are implemented and verified against live local Docker services (`PostgreSQL`, `Redis`, `MinIO`, `Mailpit`), `phase4-kanban-notifications.test.ts` + `phase5-routing-tasks-quotas.test.ts` (`8/8` passing), plus API & Web `lint`/`typecheck`/`build`. Ready for PR merge into `main`.

---

## Completed Phases & Milestones

| Phase / Milestone     | Scope                                                                               | Status   | Key Artifact / Migration                                                                                                                                                 |
| :-------------------- | :---------------------------------------------------------------------------------- | :------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 0A**          | Monorepo foundation, shared primitives, fail-fast env, DB client & extensions       | Complete | `packages/database/prisma/migrations/000000000000_init_extensions/migration.sql`, `docs/adr/0001-monorepo-and-hybrid-api.md`                                             |
| **Phase 0B**          | Hybrid Express + Apollo GraphQL + Socket.IO scaffold, Next.js shell, CI & E2E smoke | Complete | `apps/api/src/app.ts`, `.github/workflows/ci.yml`, `tests/e2e/smoke.spec.ts`                                                                                             |
| **Phase 1**           | Multi-Tenant Auth, RBAC, Workspace Bootstrap, Audit Log & Recycle Bin               | Complete | `packages/database/prisma/migrations/20261216152929_phase_1_auth_tenancy_governance/migration.sql`, `docs/adr/0002-phase1-auth-tenancy-and-extension-hooks.md`           |
| **Phase 2**           | Lead Management, Deduplication, Streaming S3 CSV Import/Export & Atomic Conversion  | Complete | `packages/database/prisma/migrations/20261219132500_phase_2_hardening_and_indexes/migration.sql`, `apps/api/src/modules/leads/`, `apps/web/src/app/(dashboard)/leads/`   |
| **Production & Demo** | Free-tier Vercel + Render + Neon + B2 deployment, 3-role demo seed & public landing | Complete | `render.yaml`, `apps/web/vercel.json`, `docs/operations/vercel-render-deployment.md`, `packages/database/src/bootstrap/demo-seed.ts` (`origin/main` `eeb8d12`)           |
| **Phase 3**           | 360° Profiles, Unified Timeline, S3 Attachments, `Ctrl+K` Search & Saved Views      | Complete | `20261220160723_phase_3_attachments_saved_views_search`, `20261221153333_phase_3_saved_view_presets_unique_index`, `docs/adr/0003-phase3-profiles-attachments-search.md` |
| **Phase 4**           | Real-Time Kanban Pipeline, Deal Lifecycle, Socket.IO Sync & Notification Center     | Complete | `20261222192624_phase_4_kanban_notifications`, `apps/api/src/modules/deals/`, `apps/api/src/modules/notifications/`, `apps/web/src/app/(dashboard)/pipeline/`            |
| **Phase 5**           | Automated Lead Routing, Follow-Up Tasks, `node-cron` Reminders, Outbox & Quotas     | Complete | `20261223063946_phase_5_routing_tasks_quotas`, `apps/api/src/modules/routing/`, `apps/api/src/modules/tasks/`, `apps/api/src/modules/quotas/`, `apps/api/src/jobs/`      |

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
- Verified with `phase4-kanban-notifications.test.ts` (`4/4` passing), full `@bizpilot/api` + `@bizpilot/shared` + `@bizpilot/database` + `@bizpilot/web` lint/typecheck/build/test suites, and 2-browser Playwright E2E `tests/e2e/phase4-pipeline.spec.ts` (`1/1` passing).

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
- Verified with `phase5-routing-tasks-quotas.test.ts` (`4/4` passing: 50-way concurrent Round-Robin fairness, concurrent advisory-locked reminder deduplication + completion cascade, `EmailOutbox` retry backoff, and live quota attainment + reopen rollback) and `@bizpilot/api` + `@bizpilot/web` `lint`/`typecheck`/`build`.

---

## Forward-Compatible Extension Hooks Status

| Hook / Registry                                         | Registration Location                                        | Current Status                                                                                             |
| :------------------------------------------------------ | :----------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| `PortfolioReassignmentRegistry`                         | `apps/api/src/modules/organizations/phase2-hooks.ts`         | Registered (`leads` + `deals` ownership reassignment inside `deactivateUser`'s `$transaction`).            |
| `StageDealMigrationRegistry` (`StageDealMigrationHook`) | `apps/api/src/modules/organizations/phase2-hooks.ts`         | Registered (active Deal count + stage migration with `DealStageHistory` inside `deactivatePipelineStage`). |
| `RecycleBinRegistry` (`RecycleBinAdapter`)              | `apps/api/src/modules/audit-recycle/recycle-bin.adapters.ts` | Registered (`LEAD`, `CONTACT`, `COMPANY`, `DEAL` with `deletedById` & active parent checks).               |

> **Note (`Attachment`):** Per ADR-0003, no `RecycleBinAdapter` is registered for `Attachment` because `RecycleBinEntityType` is scoped to primary CRM entities. Automated purging of soft-deleted B2/S3 objects is deferred to Phase 5 `CLEANUP_CRON`.

---

## Latest Verification Results (Local Isolated Docker DB, No Browsers)

- **Verified Commits:** DB, Turbo, codegen, and schema checks ran on `2a8d49c` against isolated local DB `bizpilot_phase3_sync_verify` (dropped after verification); `pnpm format:check` ran clean (exit `0`) on `50a6561` (pushed to `origin/phase-3-profiles-search`).
- **Prisma Validate, Generate, Deploy & Diff:** **8 / 8** migrations applied cleanly (`prisma validate` exit `0`, `db:generate` Prisma `6.19.3` exit `0`, `prisma migrate diff --from-schema-datasource prisma --to-schema-datamodel prisma --script` returned `-- This is an empty migration.`):
  1. `000000000000_init_extensions`
  2. `20261216152929_phase_1_auth_tenancy_governance`
  3. `20261218093931_phase2_crm_indexes`
  4. `20261218164849_phase_2_schema_histories_imports`
  5. `20261218235900_add_csv_error_report_storage_key`
  6. `20261219132500_phase_2_hardening_and_indexes`
  7. `20261220160723_phase_3_attachments_saved_views_search`
  8. `20261221153333_phase_3_saved_view_presets_unique_index`
- **Workspace Pipeline (`pnpm turbo lint typecheck test test:integration build --force --ui=stream`):** **18 / 18** tasks passed (`0 cached`, `1m48.177s`), plus `pnpm format:check` exit `0`, `graphql:schema` exit `0`, and `codegen` exit `0` (`0` schema/codegen drift):
  - `@bizpilot/shared:test`: **14 / 14** (`1/1` file)
  - `@bizpilot/database:test`: **9 / 9** (`1/1` file, includes `origin/main` demo-seed unit tests)
  - `@bizpilot/database:test:integration`: **4 / 4** (`1/1` file, includes demo-seed idempotency test)
  - `@bizpilot/api:test`: **45 / 45** (`11/11` files):
    - `health.test.ts`: **8 / 8**
    - `demo-seed-auth.test.ts`: **1 / 1**
    - `phase1-auth-security.test.ts`: **5 / 5**
    - `phase1-offboarding-stages-logo.test.ts`: **4 / 4**
    - `phase1-tenancy-rbac.test.ts`: **3 / 3**
    - `phase1-audit-recycle.test.ts`: **2 / 2**
    - `phase2-recycle-bin-adapters.test.ts`: **6 / 6**
    - `phase2-verification-gate.test.ts`: **5 / 5**
    - `phase3-feature2-profiles.test.ts`: **6 / 6**
    - `phase3-attachments.test.ts`: **2 / 2**
    - `phase3-search-saved-views.test.ts`: **3 / 3**
  - `@bizpilot/web:test`: `0` test files (`--passWithNoTests`, exit `0`)
  - `@bizpilot/web:build`: **19** App Router `page.tsx` routes (including `/companies/[id]` and `/contacts/[id]`) + `/apple-icon` + `/icon.svg` + `/_not-found` + Next.js middleware (`35 kB`) compiled cleanly with synthetic `API_PROXY_TARGET` / `NEXT_PUBLIC_SOCKET_URL` and unset `NEXT_PUBLIC_API_URL`.
- **Pending / Not Yet Executed:**
  - Opening and merging the GitHub PR (`phase-3-profiles-search` → `main` via merge commit).
  - Automatic Render deploy applying the `2` new Phase 3 migrations on live Neon PostgreSQL.
  - Manual post-merge smoke tests on `https://crm-platform-cyphex.vercel.app` and `https://bizpilot-api-sote.onrender.com` (`Ctrl+K` search, `/contacts/[id]`, `/companies/[id]`, B2 attachment upload/download, and Saved Views).

---

## Known Deferred Items

- **Soft-Deleted Attachment S3/B2 Purge Lifecycle:** Deferred to Phase 5 `CLEANUP_CRON` (per ADR-0003).
- **`migration_lock.toml` cleanup & Phase 4 frontend carry-overs:** Intentionally deferred out of the Phase 3 sync/hardening PR.

---

## Phase 4 Readiness Notes

- Phase 4 (`implementation_plan.md` §8 — `Notification` model, `pipelineBoard` / `stageDeals`, optimistic-concurrency `moveDealStage`, `DealStageHistory`, mandatory `WinLossReason`, Socket.IO multi-user room sync, and persistent notification center) can build directly on `DealService`, `PipelineStage`, `WinLossReason`, `stageLoader`, `winLossReasonLoader`, and `ActivityService` Deal-to-timeline propagation.
- Single-node in-memory Socket.IO works directly on the existing Render Free instance using `CORS_ALLOWED_ORIGINS` and `JWT_ACCESS_SECRET` (no new required Vercel or Render env vars; direct WSS connects via `NEXT_PUBLIC_SOCKET_URL`).
- Keep `CRON_ENABLED=false` on Neon Free until Phase 5 cron intervals are tuned to stay within Neon's `100` CU-hour/month free quota.
- Regenerate `apps/api/src/graphql/schema.graphql` (`pnpm --filter @bizpilot/api graphql:schema`) and `apps/web/src/graphql/generated.ts` (`pnpm --filter @bizpilot/web codegen`) after every GraphQL schema change.
