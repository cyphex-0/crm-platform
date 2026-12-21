import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import argon2 from "argon2";
import { DEFAULT_SAVED_VIEWS, Prisma, disconnectPrisma } from "@bizpilot/database";
import { ErrorCode } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildCompanySearchSql,
  escapeLikePattern,
} from "../modules/search/global-search.service.js";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

async function registerOrganization(harness: LiveTestHarness, label: string) {
  const suffix = randomUUID().slice(0, 8);
  const response = await request(harness.runtime.app)
    .post("/api/v1/auth/register-workspace")
    .send({
      organizationName: `${label} ${suffix}`,
      fullName: `${label} Admin`,
      email: `${label.toLowerCase().replaceAll(" ", "-")}-${suffix}@example.com`,
      password: "Password123!",
    });

  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return {
    id: response.body.organization.id as string,
    token: response.body.accessToken as string,
    userId: response.body.user.id as string,
  };
}

async function graphqlRequest<TData = Record<string, unknown>>(
  harness: LiveTestHarness,
  token: string,
  query: string,
  variables: Record<string, unknown> = {},
) {
  const response = await request(harness.runtime.app)
    .post("/graphql")
    .set("Authorization", `Bearer ${token}`)
    .send({ query, variables });

  expect(response.status).toBe(200);
  return response.body as {
    data?: TData;
    errors?: Array<{ message: string; extensions?: { code?: string; httpStatus?: number } }>;
  };
}

describe("Phase 3 Global Search & Saved Views", () => {
  let harness: LiveTestHarness;

  beforeAll(async () => {
    harness = await createLiveTestHarness({
      envOverrides: {
        GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE: "5",
      },
    });
  }, 60_000);

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
    await disconnectPrisma();
  });

  it("enforces tenant isolation, excludes soft-deleted records, enforces REP visibility, caps limitPerType, and responds in < 100ms", async () => {
    const orgA = await registerOrganization(harness, "SearchOrgA");
    const orgB = await registerOrganization(harness, "SearchOrgB");

    const openStageA = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: orgA.id, isClosed: false },
      orderBy: { order: "asc" },
    });

    const repEmail = `rep-search-${randomUUID().slice(0, 8)}@example.com`;
    const repUser = await harness.prisma.user.create({
      data: {
        organizationId: orgA.id,
        email: repEmail,
        normalizedEmail: repEmail,
        passwordHash: await argon2.hash("Password123!"),
        fullName: "Search Rep",
        role: "REP",
        status: "ACTIVE",
      },
    });
    const repLogin = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email: repEmail, password: "Password123!" });
    expect(repLogin.status).toBe(200);
    const repToken = repLogin.body.accessToken as string;

    const token = `Zirconium${randomUUID().slice(0, 6)}`;

    // Seed active records owned by Admin and REP, plus soft-deleted records, plus OrgB records
    const adminCompany = await harness.prisma.company.create({
      data: {
        organizationId: orgA.id,
        name: `${token} Admin Company`,
        normalizedName: `${token.toLowerCase()} admin company`,
        domain: `${token.toLowerCase()}.example.com`,
        ownerId: orgA.userId,
      },
    });
    const repCompany = await harness.prisma.company.create({
      data: {
        organizationId: orgA.id,
        name: `${token} Rep Company`,
        normalizedName: `${token.toLowerCase()} rep company`,
        ownerId: repUser.id,
      },
    });
    await harness.prisma.company.create({
      data: {
        organizationId: orgA.id,
        name: `${token} Deleted Company`,
        normalizedName: `${token.toLowerCase()} deleted company`,
        ownerId: orgA.userId,
        deletedAt: new Date(),
      },
    });
    await harness.prisma.company.create({
      data: {
        organizationId: orgB.id,
        name: `${token} OrgB Company`,
        normalizedName: `${token.toLowerCase()} orgb company`,
        ownerId: orgB.userId,
      },
    });

    await harness.prisma.contact.create({
      data: {
        organizationId: orgA.id,
        companyId: adminCompany.id,
        firstName: token,
        lastName: "Contact",
        fullName: `${token} Contact`,
        email: `${token.toLowerCase()}@example.com`,
        ownerId: orgA.userId,
      },
    });
    await harness.prisma.lead.create({
      data: {
        organizationId: orgA.id,
        firstName: token,
        lastName: "Lead",
        fullName: `${token} Lead`,
        companyName: `${token} Prospect`,
        status: "NEW",
        source: "WEBSITE",
        ownerId: orgA.userId,
      },
    });
    await harness.prisma.deal.create({
      data: {
        organizationId: orgA.id,
        companyId: adminCompany.id,
        stageId: openStageA.id,
        title: `${token} Deal`,
        value: "9000.00",
        currency: "USD",
        status: "OPEN",
        ownerId: orgA.userId,
      },
    });

    // Seed extra companies to test limitPerType cap (env max = 5)
    await Promise.all(
      Array.from({ length: 7 }, (_, i) =>
        harness.prisma.company.create({
          data: {
            organizationId: orgA.id,
            name: `${token} Extra ${i}`,
            normalizedName: `${token.toLowerCase()} extra ${i}`,
            ownerId: orgA.userId,
          },
        }),
      ),
    );

    const searchQuery = `
      query GlobalSearch($query: String!, $limitPerType: Int) {
        globalSearch(query: $query, limitPerType: $limitPerType) {
          query
          leads { id title subtitle href score }
          contacts { id title subtitle href score }
          companies { id title subtitle href score }
          deals { id title subtitle href score }
        }
      }
    `;

    // Warm-up + timing check (< 100ms) on GlobalSearchService (4 parallel pg_trgm queries)
    await harness.runtime.services.globalSearchService.search(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      token,
      20,
    );
    const startMs = performance.now();
    await harness.runtime.services.globalSearchService.search(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      token,
      20,
    );
    const elapsedMs = performance.now() - startMs;

    const orgASearch = await graphqlRequest<{
      globalSearch: {
        leads: Array<{ id: string; title: string; href: string }>;
        contacts: Array<{ id: string; title: string; href: string }>;
        companies: Array<{ id: string; title: string; href: string }>;
        deals: Array<{ id: string; title: string; href: string }>;
      };
    }>(harness, orgA.token, searchQuery, { query: token, limitPerType: 20 });

    expect(orgASearch.errors).toBeUndefined();
    expect(orgASearch.data?.globalSearch.leads).toHaveLength(1);
    expect(orgASearch.data?.globalSearch.leads[0]?.href).toMatch(/^\/leads\//);
    expect(orgASearch.data?.globalSearch.contacts).toHaveLength(1);
    expect(orgASearch.data?.globalSearch.deals).toHaveLength(1);
    // Capped at GLOBAL_SEARCH_MAX_LIMIT_PER_TYPE = 5, and excludes deleted + OrgB
    expect(orgASearch.data?.globalSearch.companies).toHaveLength(5);
    expect(orgASearch.data?.globalSearch.companies.some((c) => c.title.includes("Deleted"))).toBe(
      false,
    );
    expect(orgASearch.data?.globalSearch.companies.some((c) => c.title.includes("OrgB"))).toBe(
      false,
    );
    expect(elapsedMs).toBeLessThan(100);

    // Org B only sees OrgB Company
    const orgBSearch = await graphqlRequest<{
      globalSearch: {
        leads: Array<{ id: string }>;
        contacts: Array<{ id: string }>;
        companies: Array<{ id: string; title: string }>;
        deals: Array<{ id: string }>;
      };
    }>(harness, orgB.token, searchQuery, { query: token });
    expect(orgBSearch.errors).toBeUndefined();
    expect(orgBSearch.data?.globalSearch.leads).toHaveLength(0);
    expect(orgBSearch.data?.globalSearch.contacts).toHaveLength(0);
    expect(orgBSearch.data?.globalSearch.deals).toHaveLength(0);
    expect(orgBSearch.data?.globalSearch.companies).toHaveLength(1);
    expect(orgBSearch.data?.globalSearch.companies[0]?.title).toContain("OrgB");

    // REP with OWN_ASSIGNED only sees repCompany
    await harness.prisma.organizationSettings.update({
      where: { organizationId: orgA.id },
      data: { repVisibilityScope: "OWN_ASSIGNED" },
    });
    const repSearch = await graphqlRequest<{
      globalSearch: {
        leads: Array<{ id: string }>;
        contacts: Array<{ id: string }>;
        companies: Array<{ id: string }>;
        deals: Array<{ id: string }>;
      };
    }>(harness, repToken, searchQuery, { query: token });
    expect(repSearch.errors).toBeUndefined();
    expect(repSearch.data?.globalSearch.leads).toHaveLength(0);
    expect(repSearch.data?.globalSearch.contacts).toHaveLength(0);
    expect(repSearch.data?.globalSearch.deals).toHaveLength(0);
    expect(repSearch.data?.globalSearch.companies).toHaveLength(1);
    expect(repSearch.data?.globalSearch.companies[0]?.id).toBe(repCompany.id);
  });

  it("bootstraps default presets, backfills idempotently, and enforces SavedView ownership & read-only presets", async () => {
    const org = await registerOrganization(harness, "SavedViewsOrg");
    const repEmail = `rep-sv-${randomUUID().slice(0, 8)}@example.com`;
    await harness.prisma.user.create({
      data: {
        organizationId: org.id,
        email: repEmail,
        normalizedEmail: repEmail,
        passwordHash: await argon2.hash("Password123!"),
        fullName: "SavedView Rep",
        role: "REP",
        status: "ACTIVE",
      },
    });
    const repLogin = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email: repEmail, password: "Password123!" });
    expect(repLogin.status).toBe(200);
    const repToken = repLogin.body.accessToken as string;

    const savedViewsQuery = `
      query SavedViews($entityType: SavedViewEntityType!) {
        savedViews(entityType: $entityType) {
          id
          name
          isShared
          isSystemPreset
          createdById
          filtersJson
          sortJson
          columnsJson
        }
      }
    `;

    // Default presets exist on registration ("At Risk Deals" for DEAL, "My Overdue Tasks" for TASK)
    const dealPresets = await graphqlRequest<{
      savedViews: Array<{ id: string; name: string; isSystemPreset: boolean }>;
    }>(harness, org.token, savedViewsQuery, { entityType: "DEAL" });
    expect(dealPresets.errors).toBeUndefined();
    const atRiskPreset = dealPresets.data?.savedViews.find((v) => v.name === "At Risk Deals");
    expect(atRiskPreset).toBeDefined();
    expect(atRiskPreset?.isSystemPreset).toBe(true);

    // Simulate an older org without system presets and verify idempotent backfill on savedViews()
    await harness.prisma.savedView.deleteMany({
      where: { organizationId: org.id, isSystemPreset: true },
    });
    const backfilledTasks = await graphqlRequest<{
      savedViews: Array<{ id: string; name: string; isSystemPreset: boolean }>;
    }>(harness, repToken, savedViewsQuery, { entityType: "TASK" });
    expect(backfilledTasks.errors).toBeUndefined();
    expect(backfilledTasks.data?.savedViews.some((v) => v.name === "My Overdue Tasks")).toBe(true);

    // Calling again is idempotent (still 1 "My Overdue Tasks")
    const backfilledAgain = await graphqlRequest<{
      savedViews: Array<{ id: string; name: string }>;
    }>(harness, org.token, savedViewsQuery, { entityType: "TASK" });
    expect(
      backfilledAgain.data?.savedViews.filter((v) => v.name === "My Overdue Tasks"),
    ).toHaveLength(1);

    // System presets are read-only
    const presetId = backfilledTasks.data!.savedViews[0]!.id;
    const editPresetRes = await graphqlRequest(
      harness,
      org.token,
      `mutation($id: UUID!, $input: UpdateSavedViewInput!) { updateSavedView(id: $id, input: $input) { id } }`,
      { id: presetId, input: { name: "Hacked Preset" } },
    );
    expect(editPresetRes.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    const deletePresetRes = await graphqlRequest(
      harness,
      org.token,
      `mutation($id: UUID!) { deleteSavedView(id: $id) { id deleted } }`,
      { id: presetId },
    );
    expect(deletePresetRes.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    // Admin creates a private view and a shared view
    const createMutation = `
      mutation CreateSavedView($input: CreateSavedViewInput!) {
        createSavedView(input: $input) {
          id
          name
          isShared
          isSystemPreset
          columnsJson
        }
      }
    `;
    const privateViewRes = await graphqlRequest<{
      createSavedView: { id: string; isShared: boolean };
    }>(harness, org.token, createMutation, {
      input: {
        entityType: "LEAD",
        name: "Admin Private Leads",
        filtersJson: { status: "NEW" },
        sortJson: { field: "createdAt", direction: "desc" },
        columnsJson: ["fullName", "email"],
        isShared: false,
      },
    });
    expect(privateViewRes.errors).toBeUndefined();
    const privateViewId = privateViewRes.data!.createSavedView.id;

    const sharedViewRes = await graphqlRequest<{
      createSavedView: { id: string; isShared: boolean };
    }>(harness, org.token, createMutation, {
      input: {
        entityType: "LEAD",
        name: "Team Shared Leads",
        filtersJson: { source: "WEBSITE" },
        sortJson: { field: "score", direction: "desc" },
        isShared: true,
      },
    });
    expect(sharedViewRes.errors).toBeUndefined();
    const sharedViewId = sharedViewRes.data!.createSavedView.id;

    // REP sees shared view + system presets, NOT Admin's private view
    const repViewsRes = await graphqlRequest<{
      savedViews: Array<{ id: string; name: string }>;
    }>(harness, repToken, savedViewsQuery, { entityType: "LEAD" });
    expect(repViewsRes.errors).toBeUndefined();
    const repViewIds = new Set(repViewsRes.data?.savedViews.map((v) => v.id));
    expect(repViewIds.has(sharedViewId)).toBe(true);
    expect(repViewIds.has(privateViewId)).toBe(false);

    // REP cannot edit or delete Admin's shared view
    const repEditShared = await graphqlRequest(
      harness,
      repToken,
      `mutation($id: UUID!, $input: UpdateSavedViewInput!) { updateSavedView(id: $id, input: $input) { id } }`,
      { id: sharedViewId, input: { name: "Rep Hijack" } },
    );
    expect(repEditShared.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    const repDeleteShared = await graphqlRequest(
      harness,
      repToken,
      `mutation($id: UUID!) { deleteSavedView(id: $id) { id deleted } }`,
      { id: sharedViewId },
    );
    expect(repDeleteShared.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    // Admin can edit and delete their own view
    const adminUpdate = await graphqlRequest<{ updateSavedView: { id: string; name: string } }>(
      harness,
      org.token,
      `mutation($id: UUID!, $input: UpdateSavedViewInput!) { updateSavedView(id: $id, input: $input) { id name } }`,
      { id: privateViewId, input: { name: "Admin Updated Leads" } },
    );
    expect(adminUpdate.errors).toBeUndefined();
    expect(adminUpdate.data?.updateSavedView.name).toBe("Admin Updated Leads");

    const adminDelete = await graphqlRequest<{
      deleteSavedView: { id: string; deleted: boolean };
    }>(harness, org.token, `mutation($id: UUID!) { deleteSavedView(id: $id) { id deleted } }`, {
      id: privateViewId,
    });
    expect(adminDelete.errors).toBeUndefined();
    expect(adminDelete.data?.deleteSavedView.deleted).toBe(true);

    // Negative: REP without SAVED_VIEWS_SHARE cannot create a shared SavedView or promote a personal view to shared
    const repCreateShared = await graphqlRequest(harness, repToken, createMutation, {
      input: {
        entityType: "LEAD",
        name: "Rep Illegal Shared",
        filtersJson: { status: "NEW" },
        sortJson: { field: "createdAt", direction: "desc" },
        isShared: true,
      },
    });
    expect(repCreateShared.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    const repCreatePersonal = await graphqlRequest<{
      createSavedView: { id: string; isShared: boolean };
    }>(harness, repToken, createMutation, {
      input: {
        entityType: "LEAD",
        name: "Rep Personal",
        filtersJson: { status: "NEW" },
        sortJson: { field: "createdAt", direction: "desc" },
        isShared: false,
      },
    });
    expect(repCreatePersonal.errors).toBeUndefined();
    const repPromoteShared = await graphqlRequest(
      harness,
      repToken,
      `mutation($id: UUID!, $input: UpdateSavedViewInput!) { updateSavedView(id: $id, input: $input) { id } }`,
      { id: repCreatePersonal.data!.createSavedView.id, input: { isShared: true } },
    );
    expect(repPromoteShared.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    // Negative: MANAGER creates a shared SavedView, gets demoted to REP, then tries editing it without passing isShared
    const demotedEmail = `demoted-sv-${randomUUID().slice(0, 8)}@example.com`;
    const demotedUser = await harness.prisma.user.create({
      data: {
        organizationId: org.id,
        email: demotedEmail,
        normalizedEmail: demotedEmail,
        passwordHash: await argon2.hash("Password123!"),
        fullName: "Demoted Manager",
        role: "MANAGER",
        status: "ACTIVE",
      },
    });
    const demotedLogin = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email: demotedEmail, password: "Password123!" });
    expect(demotedLogin.status).toBe(200);
    const demotedToken = demotedLogin.body.accessToken as string;

    const mgrSharedRes = await graphqlRequest<{
      createSavedView: { id: string; isShared: boolean };
    }>(harness, demotedToken, createMutation, {
      input: {
        entityType: "LEAD",
        name: "Manager Shared Leads",
        filtersJson: { status: "NEW" },
        sortJson: { field: "createdAt", direction: "desc" },
        isShared: true,
      },
    });
    expect(mgrSharedRes.errors).toBeUndefined();
    const mgrSharedId = mgrSharedRes.data!.createSavedView.id;

    await harness.prisma.user.update({
      where: { id: demotedUser.id },
      data: { role: "REP" },
    });

    const editAfterDemote = await graphqlRequest(
      harness,
      demotedToken,
      `mutation($id: UUID!, $input: UpdateSavedViewInput!) { updateSavedView(id: $id, input: $input) { id } }`,
      { id: mgrSharedId, input: { name: "Edited" } },
    );
    expect(editAfterDemote.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    // Negative: unsupported filter keys rejected by per-entityType Zod schema
    const invalidFilterCreate = await graphqlRequest(harness, org.token, createMutation, {
      input: {
        entityType: "COMPANY",
        name: "Invalid Filter View",
        filtersJson: { lifecycleStatus: "ACTIVE_CUSTOMER" },
        sortJson: { field: "name", direction: "asc" },
      },
    });
    expect(invalidFilterCreate.errors).toBeDefined();

    // columnsJson can be cleared with null (Prisma.DbNull)
    const withCols = await graphqlRequest<{
      createSavedView: { id: string; columnsJson: string[] | null };
    }>(harness, org.token, createMutation, {
      input: {
        entityType: "COMPANY",
        name: "Clearable Columns View",
        filtersJson: { search: "Acme" },
        sortJson: { field: "name", direction: "asc" },
        columnsJson: ["name", "industry"],
      },
    });
    expect(withCols.errors).toBeUndefined();
    expect(withCols.data?.createSavedView.columnsJson).toEqual(["name", "industry"]);

    const clearedCols = await graphqlRequest<{
      updateSavedView: { id: string; columnsJson: string[] | null };
    }>(
      harness,
      org.token,
      `mutation($id: UUID!, $input: UpdateSavedViewInput!) { updateSavedView(id: $id, input: $input) { id columnsJson } }`,
      { id: withCols.data!.createSavedView.id, input: { columnsJson: null } },
    );
    expect(clearedCols.errors).toBeUndefined();
    expect(clearedCols.data?.updateSavedView.columnsJson).toBeNull();

    // Cross-tenant SavedView list/edit/delete rejected
    const orgB = await registerOrganization(harness, "SavedViewsOrgB");
    const orgBViews = await graphqlRequest<{
      savedViews: Array<{ id: string }>;
    }>(harness, orgB.token, savedViewsQuery, { entityType: "COMPANY" });
    expect(orgBViews.data?.savedViews.some((v) => v.id === withCols.data!.createSavedView.id)).toBe(
      false,
    );

    const orgBEditOrgA = await graphqlRequest(
      harness,
      orgB.token,
      `mutation($id: UUID!, $input: UpdateSavedViewInput!) { updateSavedView(id: $id, input: $input) { id } }`,
      { id: withCols.data!.createSavedView.id, input: { name: "CrossTenantHack" } },
    );
    expect(orgBEditOrgA.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    const orgBDeleteOrgA = await graphqlRequest(
      harness,
      orgB.token,
      `mutation($id: UUID!) { deleteSavedView(id: $id) { id deleted } }`,
      { id: withCols.data!.createSavedView.id },
    );
    expect(orgBDeleteOrgA.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    // Concurrent ensureDefaultSavedViews creates no duplicates
    await harness.prisma.savedView.deleteMany({
      where: { organizationId: org.id, isSystemPreset: true },
    });
    await Promise.all([
      harness.runtime.services.savedViewService.list(
        { userId: org.userId, organizationId: org.id, role: "ADMIN", email: "a@test.com" },
        "DEAL",
      ),
      harness.runtime.services.savedViewService.list(
        { userId: org.userId, organizationId: org.id, role: "ADMIN", email: "a@test.com" },
        "DEAL",
      ),
      harness.runtime.services.savedViewService.list(
        { userId: org.userId, organizationId: org.id, role: "ADMIN", email: "a@test.com" },
        "LEAD",
      ),
    ]);
    const presetCount = await harness.prisma.savedView.count({
      where: { organizationId: org.id, isSystemPreset: true },
    });
    expect(presetCount).toBe(DEFAULT_SAVED_VIEWS.length);

    // Repeated savedViews read skips INSERT/DELETE write queries when presets already match
    const recordedQueries: string[] = [];
    let captureQueries = false;
    harness.prisma.$on("query", (event) => {
      if (captureQueries) {
        recordedQueries.push(event.query);
      }
    });
    captureQueries = true;
    await harness.runtime.services.savedViewService.list(
      { userId: org.userId, organizationId: org.id, role: "ADMIN", email: "a@test.com" },
      "DEAL",
    );
    captureQueries = false;
    const presetWriteQueries = recordedQueries.filter((q) =>
      /^\s*(INSERT|DELETE|UPDATE)\b/i.test(q),
    );
    expect(presetWriteQueries).toEqual([]);
  });

  it("uses *_trgm_idx partial GIN indexes (EXPLAIN) and escapes LIKE wildcards", async () => {
    const org = await registerOrganization(harness, "TrgmExplainOrg");
    const uniqueSuffix = randomUUID().slice(0, 8);
    await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: `Acme Normal ${uniqueSuffix}`,
        normalizedName: `acme normal ${uniqueSuffix}`,
        ownerId: org.userId,
      },
    });
    const wildcardCompany = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: `100% Real_${uniqueSuffix}`,
        normalizedName: `100% real_${uniqueSuffix}`,
        ownerId: org.userId,
      },
    });

    // Wildcard escaping: "100%" and "___" must not match "Acme Normal"
    const pctResult = await harness.runtime.services.globalSearchService.search(
      { userId: org.userId, organizationId: org.id, role: "ADMIN", email: "a@test.com" },
      "100%",
    );
    expect(pctResult.companies.map((c) => c.id)).toEqual([wildcardCompany.id]);

    const underscoreResult = await harness.runtime.services.globalSearchService.search(
      { userId: org.userId, organizationId: org.id, role: "ADMIN", email: "a@test.com" },
      "____",
    );
    expect(underscoreResult.companies).toEqual([]);

    // Seed enough rows + ANALYZE so planner prefers *_trgm_idx over org-level B-tree scan
    await harness.prisma.company.createMany({
      data: Array.from({ length: 3000 }, (_, i) => ({
        organizationId: org.id,
        name: `OtherCo ${i} ${uniqueSuffix}`,
        normalizedName: `otherco ${i} ${uniqueSuffix}`,
        domain: `otherco-${i}-${uniqueSuffix}.example.com`,
        ownerId: org.userId,
      })),
    });
    await harness.prisma.$executeRaw`VACUUM ANALYZE "Company"`;

    // EXPLAIN verification using the exact SQL built by GlobalSearchService
    const companySql = buildCompanySearchSql({
      orgId: org.id,
      ownerId: null,
      query: "Z9q",
      likePattern: `%${escapeLikePattern("Z9q")}%`,
      limit: 10,
    });
    const explainLines = await harness.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL enable_seqscan = off`;
      await tx.$executeRaw`SET LOCAL enable_indexscan = off`;
      await tx.$executeRaw`SELECT set_config('pg_trgm.similarity_threshold', '0.3', true)`;
      const explainQuery = Prisma.sql`EXPLAIN (FORMAT TEXT) ${companySql}`;
      const rows = await tx.$queryRaw<Array<{ "QUERY PLAN": string }>>(explainQuery);
      return rows.map((r) => r["QUERY PLAN"]).join("\n");
    });

    expect(explainLines).toMatch(/Company_name_trgm_idx|Company_domain_trgm_idx/);
  });
});
