import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import argon2 from "argon2";
import { disconnectPrisma } from "@bizpilot/database";
import { ErrorCode } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
    expect(
      orgASearch.data?.globalSearch.companies.some((c) => c.title.includes("Deleted")),
    ).toBe(false);
    expect(
      orgASearch.data?.globalSearch.companies.some((c) => c.title.includes("OrgB")),
    ).toBe(false);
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
    }>(
      harness,
      org.token,
      `mutation($id: UUID!) { deleteSavedView(id: $id) { id deleted } }`,
      { id: privateViewId },
    );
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
  });
});
