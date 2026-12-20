# ADR-0003: Phase 3 360° Profiles, S3 Attachments, Global Search & Saved Views

- **Status:** Accepted
- **Date:** 2026-12-20
- **Owners:** BizPilot Architecture

## Context

Phase 3 delivers Feature 2 (360° Contact & Company profiles with unified chronological communication logs and file attachments) and Backbone 3 (`Ctrl+K` Global Command Search via `pg_trgm` and Saved Views with system presets), while preserving strict multi-tenant isolation, O(1) DataLoader query bounds, and zero-hardcoding invariants.

## Decision

1. **Pure DataLoader Resolution for 360° Profiles & Per-Request Auth Memoization:**
   - `company360(id)` and `contact360(id)` resolve the root entity, linked contacts/deals/company, attachments, open task counts, and the first timeline page exclusively through per-request, `{ orgId, id }`-keyed DataLoaders (`companyLoader`, `contactLoader`, `stageLoader`, `winLossReasonLoader`, `contactsByCompanyLoader`, `dealsByCompanyLoader`, `dealsByContactLoader`, `attachmentsByEntityLoader`, `openTasksCountLoader`, `firstTimelinePageByEntityLoader`).
   - `requireGqlAuth` memoizes `resolveActiveAuthContext` per `GraphQLContext` instance via a `WeakMap` so nested field resolvers share a single live-DB user/org verification query per request, keeping `company360` at `<= 12` SQL queries even with 25 contacts, 20 deals, 50 activities, and 10 attachments.
2. **Deal-to-Timeline Propagation & Company Soft-Delete Guard:**
   - `ActivityService.create` resolves `Deal.companyId` and `Deal.contactId` when `dealId` is provided, updates `lastActivityAt` across all linked entities, and clears `Deal.isAtRisk = false` atomically inside `$transaction`.
   - `CompanyService.softDelete` blocks deletion with `CONFLICT` (`409`) whenever open, non-deleted `Deal` records exist.
3. **REST S3 Streaming Attachments with Magic-Byte Verification:**
   - Per ADR-0001, attachments use Express REST (`/api/v1/attachments`) with `multer.diskStorage` bounded by `MAX_ATTACHMENT_BYTES`, `file-type` magic-byte inspection against `ALLOWED_ATTACHMENT_MIME_TYPES`, explicit rejection of executables/HTML/SVG (even when renamed to `.pdf` or `.txt`), stream draining on rejection, S3 cleanup on DB insert failure, and `Content-Disposition: attachment` + `X-Content-Type-Options: nosniff` on download.
   - `Attachment` soft-delete (`softDeleteAttachment`) sets `deletedAt`/`deletedById` and records `AuditLog`; no `RecycleBinAdapter` was registered because `RecycleBinEntityType` is scoped to primary CRM entities rather than child file attachments.
4. **Parameterized `pg_trgm` Global Search & Preset-Backed Saved Views:**
   - `GlobalSearchService` executes parallel parameterized `$queryRaw` queries across `Lead`, `Contact`, `Company`, and `Deal` using partial `gin_trgm_ops` indexes (`WHERE "deletedAt" IS NULL`), `GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE`, `GLOBAL_SEARCH_MIN_SIMILARITY`, RBAC read permissions, and `repVisibilityScope`.
   - `SavedView` default system presets (`DEFAULT_SAVED_VIEWS` in `default-workspace-config.ts`) are seeded on registration via `WorkspaceBootstrapService.ensureDefaultSavedViews` and idempotently backfilled for existing workspaces on `savedViews` queries; system presets are read-only and personal views are editable/deletable only by their creator.

## Consequences

- **Positive:** Constant SQL query count on 360° profile pages, sub-100ms trigram command search, zero-leakage private S3 attachment streaming, and consistent preset availability across both new and existing organizations.
- **Trade-offs / Risks:** `firstTimelinePageByEntityLoader` loads the first page (25 items) and computes `totalCount` per entity; future high-volume accounts (>10,000 activities per entity) can split count and slice into separate `LIMIT`-bounded queries if needed.
