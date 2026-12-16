# BizPilot CRM — Engineering Progress Tracker

- **Active Feature Branch:** `auth-rbac-tenancy-jim`
- **Completed Phases:** `Phase 0A`, `Phase 0B`, `Phase 1`
- **Overall Status:** Phase 1 complete and verified against live PostgreSQL, Redis, MinIO, Mailpit, and Playwright Chromium services. Ready to begin Phase 2.

---

## Completed Phases

| Phase        | Scope                                                                               | Status   | Key Artifact / Migration                                                                                                                                       |
| :----------- | :---------------------------------------------------------------------------------- | :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Phase 0A** | Monorepo foundation, shared primitives, fail-fast env, DB client & extensions       | Complete | `packages/database/prisma/migrations/000000000000_init_extensions/migration.sql`, `docs/adr/0001-monorepo-and-hybrid-api.md`                                   |
| **Phase 0B** | Hybrid Express + Apollo GraphQL + Socket.IO scaffold, Next.js shell, CI & E2E smoke | Complete | `apps/api/src/app.ts`, `.github/workflows/ci.yml`, `tests/e2e/smoke.spec.ts`                                                                                   |
| **Phase 1**  | Multi-Tenant Auth, RBAC, Workspace Bootstrap, Audit Log & Recycle Bin               | Complete | `packages/database/prisma/migrations/20261216152929_phase_1_auth_tenancy_governance/migration.sql`, `docs/adr/0002-phase1-auth-tenancy-and-extension-hooks.md` |

---

## Phase 1 Deliverables Summary

### Database & Shared Validation (`packages/database`, `packages/shared`)

- Added all 12 Phase 1 models and 6 enums in `packages/database/prisma/schema.prisma` (`Organization`, `OrganizationSettings`, `OrganizationCurrencyRate`, `PipelineStage`, `WinLossReason`, `LeadScoringRule`, `User`, `RefreshSession`, `Invitation`, `PasswordResetToken`, `AuditLog`, `JobExecutionLog`) and applied forward migration `packages/database/prisma/migrations/20261216152929_phase_1_auth_tenancy_governance/migration.sql`.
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

### Transport Contracts (`apps/api/src`)

- **Express REST:**
  - `apps/api/src/rest/auth.routes.ts`: `POST /api/v1/auth/register-workspace`, `/login`, `/refresh`, `/logout`, `/accept-invite`, `/forgot-password`, `/reset-password` (rate-limited + `Origin` / `X-BizPilot-Client: web` CSRF checks on cookie mutation routes).
  - `apps/api/src/rest/organizations.routes.ts`: `POST` (`ADMIN`-only upload) and `GET` (authenticated `X-Content-Type-Options: nosniff` stream) `/api/v1/organizations/logo`.
  - `apps/api/src/middleware/rbac-guard.ts`: `createRequireAuth` / `createRequirePermission` verifying live PostgreSQL `User.status === "ACTIVE"`, `Organization.status === "ACTIVE"`, and syncing live `role`.
- **GraphQL (`/graphql`):**
  - `apps/api/src/graphql/{typeDefs/phase1.typeDefs.ts,resolvers/phase1.resolvers.ts,auth-guards.ts,dataloaders.ts,print-schema.ts,schema.graphql}`: all Section 5.2 Queries & Mutations, live-DB guards (`requireGqlAuth`, `requireGqlPermission`), and tenant-scoped `userLoader` / `organizationLoader`.
- **Socket.IO:**
  - `apps/api/src/realtime/socket-server.ts`: strict JWT handshake verification checking active user/org, `auth:refresh` listener, and `disconnectUserSockets(organizationId, userId)` for offboarding.

### Frontend & Codegen (`apps/web/src`)

- `apps/web/codegen.ts` + `apps/web/src/graphql/{auth,organizations,users,pipeline,audit-recycle}.graphql` → deterministic offline generation of `apps/web/src/graphql/generated.ts`.
- `apps/web/src/middleware.ts`, `apps/web/src/providers/{auth-provider.tsx,apollo-provider.tsx}`, `apps/web/src/components/layout/{dashboard-shell.tsx,org-logo-image.tsx}`, and reusable UI primitives under `apps/web/src/components/ui/`.
- **Public & Dashboard Routes:**
  - Public: `/login`, `/register`, `/accept-invite`, `/forgot-password`, `/reset-password` (plus existing `/` smoke root).
  - Protected Dashboard: `/dashboard`, `/settings`, `/settings/users`, `/settings/pipeline`, `/audit-log`, `/recycle-bin`.

### Architecture Decision Record

- `docs/adr/0002-phase1-auth-tenancy-and-extension-hooks.md`

---

## Forward-Compatible Extension Hooks Ready for Phase 2+

| Hook / Registry                                         | Exact File Path                                                         | Purpose in Phase 2+                                                                                                                                                        |
| :------------------------------------------------------ | :---------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PortfolioReassignmentRegistry`                         | `apps/api/src/modules/organizations/portfolio-reassignment.registry.ts` | Executes registered Lead, Deal, and Task ownership transfer handlers inside `deactivateUser`'s `$transaction`.                                                             |
| `StageDealMigrationRegistry` (`StageDealMigrationHook`) | `apps/api/src/modules/organizations/stage-deal-migration.registry.ts`   | Counts active non-deleted Deals in a stage and migrates them cleanly inside `deactivatePipelineStage`'s `$transaction`.                                                    |
| `RecycleBinRegistry` (`RecycleBinAdapter`)              | `apps/api/src/modules/audit-recycle/recycle-bin.service.ts`             | Registers entity-specific `listDeleted`, conflict-checked `restore`, and Admin `purge` (+ post-commit S3 cleanup) adapters without modifying Phase 1 governance endpoints. |

---

## Latest Verification Results (Uncached Run Against Live Docker Services)

- **Format Check (`pnpm format:check`):** Passed across all matched repository files.
- **Database Seed Check (`pnpm db:seed`):** Passed (exit `0`).
- **Workspace Pipeline (`pnpm turbo lint typecheck test test:integration build --force`):**
  - **18 / 18** Turborepo tasks succeeded (`0 cached`).
  - `@bizpilot/shared:test`: **14 / 14** tests passed (`src/__tests__/shared.test.ts`).
  - `@bizpilot/database:test:integration`: **3 / 3** tests passed (`src/__tests__/database.test.ts`).
  - `@bizpilot/api:test`: **21 / 21** tests passed across 5 test files (`health.test.ts` [7], `phase1-auth-security.test.ts` [5], `phase1-offboarding-stages-logo.test.ts` [4], `phase1-tenancy-rbac.test.ts` [3], `phase1-audit-recycle.test.ts` [2] — covering PostgreSQL, live Redis readiness/rate-limit store, MinIO logo validation/streaming, Mailpit invite/reset delivery & concurrent `acceptInvite`, Socket.IO offboarding disconnect, Recycle Bin, and secret-redacted Audit Log).
  - `@bizpilot/web:build`: All 15 App Router routes + Next.js middleware compiled with zero lint or type errors.
- **Playwright E2E Suite (`pnpm test:e2e` against production `apps/api` + `apps/web`):**
  - **3 / 3** Chromium tests passed (`tests/e2e/smoke.spec.ts` [2] and `tests/e2e/phase1-auth-rbac.spec.ts` [1] — register workspace → upload PNG logo & update settings → invite Rep via Mailpit API → accept invite in fresh browser context → verify Rep RBAC navigation & `/audit-log` denial → inspect Audit Log diff drawer → logout & middleware redirect).

---

## Phase 2 Readiness Notes

- Local environment requires active Docker Compose services (`postgres`, `redis`, `minio`, `mailpit`, with `minio-init` exiting `0`) and root `.env`.
- When introducing Phase 2 CRM entities (`Lead`, `Company`, `Contact`, `AccountMembership`, etc.), register domain implementations on:
  1. `RecycleBinRegistry` for soft-delete restore/purge support.
  2. `PortfolioReassignmentRegistry` for Lead ownership transfer during user offboarding.
- Update `apps/api/src/graphql/schema.graphql` via `pnpm --filter @bizpilot/api graphql:schema` followed by `pnpm --filter @bizpilot/web codegen` whenever schema definitions change.
