# BizPilot CRM — Engineering Progress Tracker

- **Active Feature Branch:** `phase-3-profiles-search` (synced with `origin/main` `eeb8d12`)
- **Completed Phases:** `Phase 0A`, `Phase 0B`, `Phase 1`, `Phase 2`, `Phase 3`
- **Overall Status:** Phase 3 complete, synced with `origin/main` production deployment configs, and verified against live PostgreSQL, Redis, MinIO, and Mailpit services (`18/18` Turborepo tasks passing, `0` cached, `0` format/schema/codegen drift). Pending manual push, GitHub PR into `main`, and post-merge smoke tests.

---

## Completed Phases

| Phase        | Scope                                                                               | Status   | Key Artifact / Migration                                                                                                                                               |
| :----------- | :---------------------------------------------------------------------------------- | :------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 0A** | Monorepo foundation, shared primitives, fail-fast env, DB client & extensions       | Complete | `packages/database/prisma/migrations/000000000000_init_extensions/migration.sql`, `docs/adr/0001-monorepo-and-hybrid-api.md`                                           |
| **Phase 0B** | Hybrid Express + Apollo GraphQL + Socket.IO scaffold, Next.js shell, CI & E2E smoke | Complete | `apps/api/src/app.ts`, `.github/workflows/ci.yml`, `tests/e2e/smoke.spec.ts`                                                                                           |
| **Phase 1**  | Multi-Tenant Auth, RBAC, Workspace Bootstrap, Audit Log & Recycle Bin               | Complete | `packages/database/prisma/migrations/20261216152929_phase_1_auth_tenancy_governance/migration.sql`, `docs/adr/0002-phase1-auth-tenancy-and-extension-hooks.md`         |
| **Phase 2**  | Lead Management, Deduplication, Streaming S3 CSV Import/Export & Atomic Conversion  | Complete | `packages/database/prisma/migrations/20261219132500_phase_2_hardening_and_indexes/migration.sql`, `apps/api/src/modules/leads/`, `apps/web/src/app/(dashboard)/leads/` |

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

## Forward-Compatible Extension Hooks Status (Phase 2 Registered)

| Hook / Registry                                         | Registration Location                                        | Status in Phase 2                                                                                          |
| :------------------------------------------------------ | :----------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| `PortfolioReassignmentRegistry`                         | `apps/api/src/modules/organizations/phase2-hooks.ts`         | Registered (`leads` + `deals` ownership reassignment inside `deactivateUser`'s `$transaction`).            |
| `StageDealMigrationRegistry` (`StageDealMigrationHook`) | `apps/api/src/modules/organizations/phase2-hooks.ts`         | Registered (active Deal count + stage migration with `DealStageHistory` inside `deactivatePipelineStage`). |
| `RecycleBinRegistry` (`RecycleBinAdapter`)              | `apps/api/src/modules/audit-recycle/recycle-bin.adapters.ts` | Registered (`LEAD`, `CONTACT`, `COMPANY`, `DEAL` with `deletedById` & active parent checks).               |

---

## Latest Verification Results (Uncached Run Against Live Docker Services)

- **Prisma Validate, Generate, Deploy & Diff:** **8 / 8** migrations applied cleanly on fresh isolated local Docker DB (`20261220160723_phase_3_attachments_saved_views_search` and `20261221153333_phase_3_saved_view_presets_unique_index`); `prisma validate` valid; `prisma migrate diff --from-schema-datasource prisma --to-schema-datamodel prisma --script` returned `-- This is an empty migration.` (exit `0`).
- **Workspace Pipeline (`pnpm turbo lint typecheck test test:integration build --force --ui=stream` & `pnpm format:check`):**
  - **18 / 18** Turborepo tasks succeeded (`0 cached`, `1m48.177s`).
  - `@bizpilot/shared:test`: **14 / 14** tests passed (`src/__tests__/shared.test.ts`).
  - `@bizpilot/database:test`: **9 / 9** tests passed (`src/__tests__/unit.test.ts`, includes `origin/main` demo-seed unit tests).
  - `@bizpilot/database:test:integration`: **4 / 4** tests passed (`src/__tests__/database.test.ts`, includes demo-seed idempotency test).
  - `@bizpilot/api:test`: **11 / 11** test files, **45 / 45** tests passed:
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
  - `@bizpilot/web:build`: All **19** App Router `page.tsx` routes (including `/companies/[id]` and `/contacts/[id]`) + `/apple-icon` + `/icon.svg` + `/_not-found` + Next.js middleware (`35 kB`) compiled cleanly with `API_PROXY_TARGET` enabled (`0` lint/type/codegen drift).
  - **Note:** `phase3-search-saved-views.test.ts` received a 1-line Prettier wrap after the Turbo run (verified via `pnpm format:check` exit `0`, zero logic change).

---

## Phase 3 Deliverables Summary

- **Database & Shared (`packages/database`, `packages/shared`):** Added `SavedViewEntityType`, `Attachment`, `SavedView`, forward migrations `20261220160723_phase_3_attachments_saved_views_search` (partial `gin_trgm_ops` indexes on `Lead(fullName)`, `Contact(fullName)`, `Company(domain)`) and `20261221153333_phase_3_saved_view_presets_unique_index` (partial unique index on system presets + stale preset cleanup), `DEFAULT_SAVED_VIEWS` in `default-workspace-config.ts`, `SAVED_VIEW_ENTITY_TYPES` in `enums.ts`, and defensive `hasPermission` optional chaining in `rbac.ts`.
- **Backend (`apps/api`):** Extended `dataloaders.ts` (SQL-bounded `firstTimelinePageByEntityLoader` via `ROW_NUMBER()` + `stageLoader`, `winLossReasonLoader`, `dealsByContactLoader`, `attachmentsByEntityLoader`, `openTasksCountLoader`), memoized `requireGqlAuth` per request, enforced `OWN_ASSIGNED` across `ActivityService` (including `listTimelineCursor` and strict parent-entity precedence on reassigned Deals), `CompanyService`, `ContactService`, and nested 360° resolvers (`Company360.timeline` & `Contact360.timeline` with accurate visible `totalCount`), added conditional `lastActivityAt` updates, secured `/api/v1/attachments` (`ATTACHMENTS_WRITE`/`ATTACHMENTS_DELETE`, parent-entity `activityId` visibility, streaming full-file text scan, hidden `storageKey`), hardened `GlobalSearchService` (`$queryRaw` raw-column `%` + `SET TRANSACTION READ ONLY` + escaped `ILIKE`) and `SavedViewService` (`SAVED_VIEWS_SHARE` on create and editing existing shared views, strict per-entity `filtersJson` Zod schemas, `Prisma.DbNull`, race-safe write-skipping `ensureDefaultSavedViews`), and added `ALLOWED_ATTACHMENT_MIME_TYPES`, `GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE`, and `GLOBAL_SEARCH_MIN_SIMILARITY` to `env.ts`, `.env.example`, `apps/api/.env.example`, and `turbo.json`.
- **Frontend (`apps/web`):** Added `Ctrl+K` `GlobalSearchTrigger` (non-focus-stealing on mount), `SavedViewsBar` (`SAVED_VIEWS_SHARE`-gated share checkbox), `ActivityTimelinePane`, `AttachmentsPane` (`ATTACHMENTS_WRITE`/`ATTACHMENTS_DELETE`-gated controls), upgraded `/contacts` & `/companies`, and built `/contacts/[id]` & `/companies/[id]` 3-pane 360° profiles.
- **ADR:** `docs/adr/0003-phase3-profiles-attachments-search.md`.

---

## Phase 4 Readiness Notes

- Phase 4 (Real-Time Kanban Pipeline, `moveDealStage` optimistic concurrency, `DealStageHistory`, mandatory Win/Loss Reasons, Socket.IO room sync, and persistent `Notification` center) can build directly on `DealService`, `PipelineStage`, `WinLossReason`, `stageLoader`, `winLossReasonLoader`, and `ActivityService` Deal-to-timeline propagation.
- Remember to update `apps/api/src/graphql/schema.graphql` and `apps/web/src/graphql/generated.ts` via `pnpm --filter @bizpilot/web codegen` after every schema change.
