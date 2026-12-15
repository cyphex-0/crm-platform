# ADR-0001: TypeScript Monorepo & Hybrid API Architecture

- **Status:** Accepted
- **Date:** 2026-12-15
- **Owners:** BizPilot Architecture

## Context

BizPilot requires strong end-to-end type safety across shared financial/security primitives, relational queries, real-time Kanban/presence events, streaming CSV/PDF I/O, and public webhook ingestion—while remaining deployable as either a unified single node or horizontally scaled API + worker processes.

## Decision

1. **Monorepo (`pnpm` + `Turborepo`):** Enforce inward dependency boundaries (`apps/*` → `packages/database` → `packages/shared` → `packages/tsconfig`) with strict TypeScript compiler checks (`strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `forceConsistentCasingInFileNames`).
2. **Hybrid Transport Layer (`GraphQL` + `Socket.IO` + `Express REST`):**
   - **GraphQL (Apollo Server v4 + DataLoaders):** Relational CRM queries, mutations, 360° profiles, Kanban reads, and analytics.
   - **Socket.IO:** Authenticated room-scoped real-time Kanban sync, notifications, quota updates, and deal presence, with Redis adapter in multi-replica production and graceful in-memory fallback when `REDIS_REQUIRED=false`.
   - **Express REST:** Cookie-based refresh auth, streaming multipart CSV/attachment uploads, `pdfmake` PDF streaming, email tracking pixels/redirects, and HMAC-capable public webhooks.

## Consequences

- **Positive:** Single source of truth for money math (`decimal.js`), RBAC permissions, normalization, and error contracts inside `@bizpilot/shared`; zero N+1 GraphQL queries; clean operational scaling via `RUN_MODE=api|worker|all`.
- **Trade-offs / Risks:** Requires disciplined separation so both GraphQL and REST transports invoke the same application services and enforce identical tenant isolation (`organizationId`) and RBAC invariants.
