# ADR-0002: Phase 1 Multi-Tenant Auth, RBAC Governance & Extension Hooks

- **Status:** Accepted
- **Date:** 2026-12-16
- **Owners:** BizPilot Architecture

## Context

Phase 1 introduces multi-tenant organization isolation, Argon2id + rotated refresh-session authentication, RBAC governance, workspace bootstrap defaults, immutable audit logging, private S3/MinIO logo storage, transactional email onboarding, and an extensible soft-delete governance layer—while preserving future-phase decouplings (`Lead`, `Company`, `Contact`, `Deal`, `Task`, `FileAsset`) without circular dependencies or speculative placeholder tables.

## Decision

1. **In-Memory Access JWT + Path-Scoped `HttpOnly` Refresh Cookies:**
   - Short-lived HS256 access tokens (`jose`) live strictly in React memory (`apps/web/src/lib/auth-session.ts`) and never in `localStorage`.
   - Opaque CSPRNG refresh tokens are hashed via SHA-256 into `RefreshSession.tokenHash` with `tokenFamilyId` tracking; any replay of an already-revoked token revokes the entire `tokenFamilyId` and appends `REFRESH_TOKEN_REUSE_DETECTED` to `AuditLog`.
   - Refresh cookies use `HttpOnly`, `SameSite=Lax`, and path `/api/v1/auth` with host-only semantics when `COOKIE_DOMAIN` is unset or `localhost`. A companion non-sensitive cookie (`bp_has_session=1`, path `/`) lets Next.js middleware guard `(dashboard)` routes while `/`, `/login`, `/register`, `/accept-invite`, `/forgot-password`, and `/reset-password` remain accessible. `/dashboard` serves as the authenticated Phase 1 home so `/` remains stable for smoke verification.
   - `/api/v1/auth/refresh` and `/api/v1/auth/logout` enforce both `Origin` verification (`CORS_ALLOWED_ORIGINS`) and `X-BizPilot-Client: web`.
   - Organization branding logos stream through Bearer-authenticated `fetch` -> object URL (`OrgLogoImage`) against `GET /api/v1/organizations/logo` with magic-byte validation (`file-type`) and `X-Content-Type-Options: nosniff`.
2. **Live-DB Identity & Role Verification Across REST & GraphQL:**
   - Both `createRequireAuth` / `createRequirePermission` (Express REST) and `requireGqlAuth` / `requireGqlPermission` (GraphQL) verify live PostgreSQL `User.status === "ACTIVE"` and `Organization.status === "ACTIVE"`, syncing the caller's live `role` on every request so demotions and deactivations take effect immediately.
3. **`Invitation`-First Onboarding with Row Locking:**
   - `Invitation` serves as the authoritative onboarding invite table (`User.passwordHash` nullable). `acceptInvite` locks the target `Invitation` row (`SELECT ... FOR UPDATE`) inside `$transaction` to eliminate concurrent acceptance races and maps `P2002` `normalizedEmail` conflicts cleanly to `409 CONFLICT`.
4. **Forward-Compatible Phase 2+ Extension Registries:**
   - `PortfolioReassignmentRegistry` (`apps/api/src/modules/organizations/portfolio-reassignment.registry.ts`) executes registered domain handlers inside `deactivateUser`'s `$transaction`.
   - `StageDealMigrationRegistry` (`apps/api/src/modules/organizations/stage-deal-migration.registry.ts`) provides `StageDealMigrationHook` for counting and migrating deals inside `deactivatePipelineStage`'s `$transaction`.
   - `RecycleBinRegistry` (`apps/api/src/modules/audit-recycle/recycle-bin.service.ts`) lets subsequent phases register entity adapters (`listDeleted`, `restore`, `purge` + post-commit S3 cleanup) without modifying Phase 1 governance routes.

## Consequences

- **Positive:** Immediate session & Socket.IO revocation on offboarding/demotion, zero N+1 lookups via tenant-scoped DataLoaders (`userLoader`, `organizationLoader`), deterministic offline GraphQL codegen from `apps/api/src/graphql/schema.graphql`, and zero Phase 1 table churn when CRM entities land in Phases 2–8.
- **Trade-offs / Risks:** Silent boot requires `POST /api/v1/auth/refresh` whenever reloading private routes; cross-origin deployments must configure `COOKIE_SECURE=true`, `COOKIE_DOMAIN`, and matching `CORS_ALLOWED_ORIGINS`. Every future feature module must register handlers on `PortfolioReassignmentRegistry`, `StageDealMigrationRegistry`, and `RecycleBinRegistry` during app bootstrap.
