# ADR-0003: Phase 3 360° Profiles, S3 Attachments, Global Search & Saved Views

- **Status:** Accepted
- **Date:** 2026-12-20 (Updated 2026-12-21)
- **Owners:** BizPilot Architecture

## Context

Phase 3 delivers Feature 2 (360° Contact & Company profiles with unified chronological communication logs and file attachments) and Backbone 3 (`Ctrl+K` Global Command Search via `pg_trgm` and Saved Views with system presets), while preserving strict multi-tenant isolation, O(1) DataLoader query bounds, and zero-hardcoding invariants.

## Decision

1. **SQL-Bounded DataLoader Resolution & Strict `OWN_ASSIGNED` Visibility:**
   - `company360(id)` and `contact360(id)` resolve the root entity, linked contacts/deals/company, attachments, open task counts, and the first timeline page exclusively through per-request, `{ orgId, id }`-keyed DataLoaders (`companyLoader`, `contactLoader`, `stageLoader`, `winLossReasonLoader`, `contactsByCompanyLoader`, `dealsByCompanyLoader`, `dealsByContactLoader`, `attachmentsByEntityLoader`, `openTasksCountLoader`, `firstTimelinePageByEntityLoader`).
   - `firstTimelinePageByEntityLoader` bounds results in PostgreSQL via `ROW_NUMBER() OVER (PARTITION BY k.entity_id ORDER BY a."occurredAt" DESC, a."id" DESC)` (`rn <= pageSize + 1`) and `COUNT(*) OVER (PARTITION BY k.entity_id)` rather than loading unbounded rows into Node.
   - `requireGqlAuth` memoizes `resolveActiveAuthContext` per `GraphQLContext` instance via a `WeakMap` so nested field resolvers share a single live-DB user/org verification query per request (`<= 12` SQL queries for `company360`).
   - `getRepVisibilityWhere` (`OWN_ASSIGNED`) is enforced across `CompanyService` (`getById`, `list`, `update`, `softDelete`, `listContacts`, `listDeals`, `linkContact`, `linkDeal`), `ContactService`, `ActivityService` (`create`, `getById`, `list`, `update`, `updateNote`, `markComplete`, `softDelete`), and nested resolvers (`Company360.{contacts,deals,timeline}`, `Contact360.{company,deals}`, `Company.{contacts,deals}`, `Contact.{company,deals}`). When an `Activity` carries a `dealId`, the `Deal`'s ownership takes precedence over shared `Company`/`Contact` links.
2. **Deal-to-Timeline Propagation, Conditional `lastActivityAt` & Company Soft-Delete Guard:**
   - `ActivityService.create` resolves `Deal.companyId` and `Deal.contactId` when `dealId` is provided, updates `lastActivityAt` on linked entities **only when `lastActivityAt IS NULL OR lastActivityAt < occurredAt`** (preventing backdated entries from moving timestamps backwards), and clears `Deal.isAtRisk = false` atomically inside `$transaction`.
   - `CompanyService.softDelete` blocks deletion with `CONFLICT` (`409`) whenever open, non-deleted `Deal` records exist.
3. **REST S3 Streaming Attachments with Magic-Byte Verification & Parent-Entity Visibility:**
   - Per ADR-0001, attachments use Express REST (`/api/v1/attachments`) with `multer.diskStorage` bounded by `MAX_ATTACHMENT_BYTES`, `Permission.ATTACHMENTS_WRITE` on upload, `Permission.ATTACHMENTS_DELETE` + `assertTargetEntitiesAccessible` on `softDelete`, `file-type` magic-byte inspection against `ALLOWED_ATTACHMENT_MIME_TYPES`, explicit rejection of executables/HTML/SVG, full-file streaming text/CSV scanning (16 KB chunks with 32-char boundary overlap) for null bytes and HTML/script markers, stream draining on rejection, S3 cleanup on DB insert failure, and `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff` on download.
   - `activityId` visibility resolves through the activity's parent entity (`dealId` / `leadId` / `contactId` / `companyId`, falling back to `actorId` only when no parent exists), allowing reps to access manager coaching attachments on their own deals while blocking cross-rep access.
   - Internal `storageKey` is kept strictly server-side (omitted from REST upload responses and GraphQL `Attachment` type). No `RecycleBinAdapter` was registered for `Attachment` because `RecycleBinEntityType` is scoped to primary CRM entities.
4. **GIN-Indexed `pg_trgm` Global Search & Preset-Backed Saved Views:**
   - `GlobalSearchService` executes parallel parameterized `$queryRaw` queries inside a `SET TRANSACTION READ ONLY` transaction with `set_config('pg_trgm.similarity_threshold', ..., true)`, raw-column `%` and `ILIKE ... ESCAPE '\'` predicates (with `%`, `_`, `\` escaped via `escapeLikePattern`) so PostgreSQL hits partial `*_trgm_idx` GIN indexes (`WHERE "deletedAt" IS NULL`), `GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE`, RBAC read permissions, and `repVisibilityScope`.
   - `SavedView` enforces `Permission.SAVED_VIEWS_SHARE` on `create`/`update` when `isShared` is `true` (and hides the share checkbox in `SavedViewsBar` for `REP`), validates `filtersJson` with strict per-`entityType` Zod schemas, clears `columnsJson` via `Prisma.DbNull`, and enforces a partial unique index (`SavedView_organizationId_entityType_name_preset_key` `WHERE "isSystemPreset" = true`) with race-safe `INSERT ... ON CONFLICT DO NOTHING` in `WorkspaceBootstrapService.ensureDefaultSavedViews`. `DEFAULT_SAVED_VIEWS` contains only presets whose filters are supported by active list pages (`My Overdue Tasks`, `At Risk Deals`, `Hot Leads`).

## Consequences

- **Positive:** Constant SQL query count and bounded memory on 360° profiles, strict `OWN_ASSIGNED` isolation across nested GraphQL and service paths, GIN-accelerated command search, zero-leakage S3 attachments, and race-safe preset seeding.
- **Trade-offs / Risks:** `GlobalSearchService` wraps each search in a read-only transaction to scope `pg_trgm.similarity_threshold` via `SET LOCAL`; `Attachment` soft-deletes do not yet have an automated S3 purge cron (deferred to Phase 5 `CLEANUP_CRON`).
