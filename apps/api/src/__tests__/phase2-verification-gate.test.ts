import { randomUUID } from "node:crypto";
import { parse as parseCsv } from "csv-parse/sync";
import { disconnectPrisma } from "@bizpilot/database";
import { ErrorCode } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDataLoaders } from "../graphql/dataloaders.js";
import { sanitizeCsvCell } from "../modules/leads/lead-csv.controller.js";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

const CSV_COLUMNS = [
  "firstName",
  "lastName",
  "companyName",
  "email",
  "phone",
  "status",
  "source",
  "score",
  "estimatedValue",
  "notes",
  "ownerId",
];

interface TestOrganization {
  id: string;
  token: string;
  userId: string;
}

interface CreatedLead {
  id: string;
  version: number;
  email: string | null;
}

function csvRow(values: string[]): string {
  return values.map((value) => `"${value.replaceAll('"', '""')}"`).join(",");
}

function csvDocument(rows: string[][]): string {
  return `${csvRow(CSV_COLUMNS)}\r\n${rows.map(csvRow).join("\r\n")}\r\n`;
}

async function registerOrganization(
  harness: LiveTestHarness,
  label: string,
): Promise<TestOrganization> {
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

async function createLead(
  harness: LiveTestHarness,
  organization: TestOrganization,
  input: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    companyName?: string;
    score?: number;
    notes?: string;
  },
): Promise<CreatedLead> {
  const response = await request(harness.runtime.app)
    .post("/api/v1/leads")
    .set("Authorization", `Bearer ${organization.token}`)
    .send({
      ...input,
      status: "NEW",
      source: "WEBSITE",
    });

  expect(response.status).toBe(201);
  return response.body.lead as CreatedLead;
}

async function importCsv(
  harness: LiveTestHarness,
  organization: TestOrganization,
  content: string,
  policy: "SKIP" | "MERGE" | "ERROR" = "SKIP",
) {
  return request(harness.runtime.app)
    .post(`/api/v1/leads/import?dedupPolicy=${policy}`)
    .set("Authorization", `Bearer ${organization.token}`)
    .type("text/csv")
    .send(content);
}

describe("Verification Gate ver-1 — Phase 2 critical invariants", () => {
  let harness: LiveTestHarness;
  let orgA: TestOrganization;
  let orgB: TestOrganization;
  let stageAId: string;
  let stageBId: string;
  const organizationIds: string[] = [];

  beforeAll(async () => {
    harness = await createLiveTestHarness();
    orgA = await registerOrganization(harness, "Verification A");
    orgB = await registerOrganization(harness, "Verification B");
    organizationIds.push(orgA.id, orgB.id);

    const [stageA, stageB] = await Promise.all([
      harness.prisma.pipelineStage.findFirst({
        where: { organizationId: orgA.id, isActive: true, isInitialQualified: true },
        select: { id: true },
      }),
      harness.prisma.pipelineStage.findFirst({
        where: { organizationId: orgB.id, isActive: true, isInitialQualified: true },
        select: { id: true },
      }),
    ]);
    expect(stageA).not.toBeNull();
    expect(stageB).not.toBeNull();
    stageAId = stageA!.id;
    stageBId = stageB!.id;
  });

  afterAll(async () => {
    if (!harness) return;
    for (const organizationId of organizationIds) {
      await harness.prisma.auditLog.deleteMany({ where: { organizationId } });
      await harness.prisma.invitation.deleteMany({ where: { organizationId } });
      await harness.prisma.organization
        .delete({ where: { id: organizationId } })
        .catch(() => undefined);
    }
    await harness.close();
    await disconnectPrisma();
  });

  it("serializes concurrent conversions and reuses shared companies without conflating contacts", async () => {
    const raceLead = await createLead(harness, orgA, {
      firstName: "Race",
      lastName: "Lead",
      email: `race-${randomUUID()}@example.com`,
      companyName: `Race Company ${randomUUID()}`,
      notes: "single conversion expected",
    });

    const conversionRequests = Array.from({ length: 10 }, () =>
      request(harness.runtime.app)
        .post(`/api/v1/leads/${raceLead.id}/convert`)
        .set("Authorization", `Bearer ${orgA.token}`)
        .send({ stageId: stageAId }),
    );
    const conversionResponses = await Promise.all(conversionRequests);
    const successes = conversionResponses.filter((response) => response.status === 201);
    const conflicts = conversionResponses.filter((response) => response.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(9);
    expect(conflicts.every((response) => response.body.error.code === ErrorCode.CONFLICT)).toBe(
      true,
    );

    const persistedRaceLead = await harness.prisma.lead.findUniqueOrThrow({
      where: { id: raceLead.id },
    });
    expect(persistedRaceLead).toMatchObject({
      status: "CONVERTED",
      version: 2,
      convertedDealId: successes[0]!.body.deal.id,
    });
    expect(persistedRaceLead.convertedAt).not.toBeNull();
    expect(
      await harness.prisma.deal.count({
        where: {
          organizationId: orgA.id,
          title: "Race Lead",
          deletedAt: null,
        },
      }),
    ).toBe(1);

    const sharedSuffix = randomUUID();
    const sharedIdentities = ["One", "Two"].map((lastName, index) => {
      const phoneSuffix = (Number.parseInt(sharedSuffix.slice(0, 4), 16) + index) % 10_000;
      return {
        lastName,
        email: `shared-${lastName.toLowerCase()}-${sharedSuffix}@example.com`,
        phone: `+1202555${String(phoneSuffix).padStart(4, "0")}`,
      };
    });
    const sharedCompany = `Shared Company ${sharedSuffix}`;
    const sharedLeads = await Promise.all(
      sharedIdentities.map(({ lastName, email, phone }) =>
        harness.prisma.lead.create({
          data: {
            organizationId: orgA.id,
            firstName: "Shared",
            lastName,
            companyName: sharedCompany,
            email,
            normalizedEmail: email,
            phone,
            normalizedPhone: phone,
            status: "NEW",
            source: "WEBSITE",
          },
        }),
      ),
    );

    const sharedConversions = await Promise.all(
      sharedLeads.map((lead) =>
        request(harness.runtime.app)
          .post(`/api/v1/leads/${lead.id}/convert`)
          .set("Authorization", `Bearer ${orgA.token}`)
          .send({ stageId: stageAId }),
      ),
    );
    expect(sharedConversions.map((response) => response.status)).toEqual([201, 201]);

    const [companyCount, contactCount, persistedSharedLeads] = await Promise.all([
      harness.prisma.company.count({
        where: { organizationId: orgA.id, name: sharedCompany, deletedAt: null },
      }),
      harness.prisma.contact.count({
        where: {
          organizationId: orgA.id,
          normalizedEmail: { in: sharedIdentities.map(({ email }) => email) },
          deletedAt: null,
        },
      }),
      harness.prisma.lead.findMany({
        where: { id: { in: sharedLeads.map((lead) => lead.id) } },
      }),
    ]);
    expect(companyCount).toBe(1);
    expect(contactCount).toBe(2);
    expect(persistedSharedLeads.map((lead) => lead.version)).toEqual([2, 2]);
    expect(new Set(persistedSharedLeads.map((lead) => lead.convertedCompanyId)).size).toBe(1);
    expect(new Set(persistedSharedLeads.map((lead) => lead.convertedContactId)).size).toBe(2);
  });

  it("sanitizes formula-leading cells on CSV export and enforces import limits and dedup policies", async () => {
    const dangerousValues = ["=1+1", "+1+1", "-1+1", "@SUM(A1:A2)", "\t=1+1", "\r=1+1"];
    for (const value of dangerousValues) {
      expect(sanitizeCsvCell(value)).toBe(`'${value}`);
      await harness.prisma.lead.create({
        data: {
          organizationId: orgA.id,
          firstName: value,
          lastName: `CSV ${randomUUID()}`,
          status: "NEW",
          source: "OTHER",
        },
      });
    }
    const exportResponse = await request(harness.runtime.app)
      .get("/api/v1/leads/export")
      .set("Authorization", `Bearer ${orgA.token}`);
    expect(exportResponse.status).toBe(200);
    const exportedRows = parseCsv(exportResponse.text, { columns: true }) as Array<
      Record<string, string>
    >;
    for (const value of dangerousValues) {
      expect(exportedRows.some((row) => row.firstName === `'${value}`)).toBe(true);
    }

    const skipEmail = `skip-${randomUUID()}@example.com`;
    await createLead(harness, orgA, {
      firstName: "Skip",
      lastName: "Existing",
      email: skipEmail,
    });
    const skipResponse = await importCsv(
      harness,
      orgA,
      csvDocument([["Skip", "Incoming", "", skipEmail, "", "NEW", "WEBSITE", "0", "", "", ""]]),
      "SKIP",
    );
    expect(skipResponse.status).toBe(200);
    expect(skipResponse.body).toMatchObject({ created: 0, skipped: 1, merged: 0, failed: 0 });

    const mergeEmail = `merge-${randomUUID()}@example.com`;
    const mergeLead = await createLead(harness, orgA, {
      firstName: "Merge",
      lastName: "Existing",
      email: mergeEmail,
    });
    const mergeResponse = await importCsv(
      harness,
      orgA,
      csvDocument([
        [
          "Merge",
          "Incoming",
          "Merged Company",
          mergeEmail,
          "",
          "NEW",
          "WEBSITE",
          "75",
          "",
          "merged note",
          "",
        ],
      ]),
      "MERGE",
    );
    expect(mergeResponse.status).toBe(200);
    expect(mergeResponse.body).toMatchObject({ created: 0, skipped: 0, merged: 1, failed: 0 });
    await expect(
      harness.prisma.lead.findUniqueOrThrow({ where: { id: mergeLead.id } }),
    ).resolves.toMatchObject({
      companyName: "Merged Company",
      score: 75,
      notes: "merged note",
      version: 2,
    });

    const errorEmail = `error-${randomUUID()}@example.com`;
    const errorLead = await createLead(harness, orgA, {
      firstName: "Error",
      lastName: "Existing",
      email: errorEmail,
    });
    const errorResponse = await importCsv(
      harness,
      orgA,
      csvDocument([["Error", "Incoming", "", errorEmail, "", "NEW", "WEBSITE", "0", "", "", ""]]),
      "ERROR",
    );
    expect(errorResponse.status).toBe(200);
    expect(errorResponse.body).toMatchObject({ created: 0, skipped: 0, merged: 0, failed: 1 });
    await expect(
      harness.prisma.lead.findUniqueOrThrow({ where: { id: errorLead.id } }),
    ).resolves.toMatchObject({ firstName: "Error", lastName: "Existing", version: 1 });

    const capMarker = `row-cap-${randomUUID()}`;
    const overRowLimit = csvDocument(
      Array.from({ length: harness.env.MAX_CSV_IMPORT_ROWS + 1 }, (_, index) => [
        "Cap",
        "Row",
        "",
        `${capMarker}-${index}@example.com`,
        "",
        "NEW",
        "WEBSITE",
        "0",
        "",
        "",
        "",
      ]),
    );
    const rowLimitResponse = await importCsv(harness, orgA, overRowLimit);
    expect(rowLimitResponse.status).toBe(400);
    expect(
      await harness.prisma.lead.count({
        where: { organizationId: orgA.id, normalizedEmail: { startsWith: capMarker } },
      }),
    ).toBe(0);

    const byteMarker = `byte-cap-${randomUUID()}@example.com`;
    const validPrefix = csvDocument([
      ["Byte", "Cap", "", byteMarker, "", "NEW", "WEBSITE", "0", "", "", ""],
    ]);
    const overByteLimit = `${validPrefix}${"x".repeat(harness.env.MAX_CSV_IMPORT_BYTES + 1)}`;
    const byteLimitResponse = await importCsv(harness, orgA, overByteLimit);
    expect(byteLimitResponse.status).toBe(400);
    expect(
      await harness.prisma.lead.count({
        where: { organizationId: orgA.id, normalizedEmail: byteMarker },
      }),
    ).toBe(0);

    const inspectOversizedResponse = await request(harness.runtime.app)
      .post("/api/v1/leads/import/inspect")
      .set("Authorization", `Bearer ${orgA.token}`)
      .attach("file", Buffer.alloc(harness.env.MAX_CSV_IMPORT_BYTES + 1024, "a"), "oversized.csv");
    expect(inspectOversizedResponse.status).toBe(400);

    const configResponse = await request(harness.runtime.app)
      .get("/api/v1/leads/import/config")
      .set("Authorization", `Bearer ${orgA.token}`);
    expect(configResponse.status).toBe(200);
    expect(configResponse.body).toEqual({
      maxBytes: harness.env.MAX_CSV_IMPORT_BYTES,
      maxRows: harness.env.MAX_CSV_IMPORT_ROWS,
    });
  });

  it("isolates lead reads, mutations, deduplication, conversion, DataLoaders, and CSV by organization", async () => {
    const identity = `tenant-${randomUUID()}`;
    const tenantEmail = `${identity}@example.com`;
    const tenantPhone = "+12025550141";
    const lead = await createLead(harness, orgA, {
      firstName: "Tenant",
      lastName: "Private",
      email: tenantEmail,
      phone: tenantPhone,
      companyName: `Tenant Company ${identity}`,
    });

    const readResponse = await request(harness.runtime.app)
      .get(`/api/v1/leads/${lead.id}`)
      .set("Authorization", `Bearer ${orgB.token}`);
    expect(readResponse.status).toBe(404);

    const updateResponse = await request(harness.runtime.app)
      .patch(`/api/v1/leads/${lead.id}`)
      .set("Authorization", `Bearer ${orgB.token}`)
      .send({ version: lead.version, firstName: "Modified" });
    expect(updateResponse.status).toBe(404);

    const deleteResponse = await request(harness.runtime.app)
      .delete(`/api/v1/leads/${lead.id}`)
      .set("Authorization", `Bearer ${orgB.token}`)
      .send({ version: lead.version });
    expect(deleteResponse.status).toBe(404);

    const conversionResponse = await request(harness.runtime.app)
      .post(`/api/v1/leads/${lead.id}/convert`)
      .set("Authorization", `Bearer ${orgB.token}`)
      .send({ stageId: stageBId });
    expect(conversionResponse.status).toBe(404);

    const dedupResponse = await request(harness.runtime.app)
      .post("/api/v1/leads/dedup-check")
      .set("Authorization", `Bearer ${orgB.token}`)
      .send({ email: tenantEmail, phone: tenantPhone });
    expect(dedupResponse.status).toBe(200);
    expect(dedupResponse.body.match).toBeNull();

    const company = await harness.prisma.company.create({
      data: { organizationId: orgA.id, name: `Loader Company ${identity}` },
    });
    const contact = await harness.prisma.contact.create({
      data: {
        organizationId: orgA.id,
        firstName: "Loader",
        lastName: "Contact",
        companyId: company.id,
      },
    });
    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: orgA.id,
        title: `Loader Deal ${identity}`,
        value: "1.00",
        currency: "USD",
        stageId: stageAId,
        companyId: company.id,
        contactId: contact.id,
      },
    });
    const loaders = createDataLoaders({
      prisma: harness.prisma,
      organizationId: orgB.id,
    });
    const [
      loadedUser,
      loadedOrganization,
      loadedCompany,
      loadedContact,
      loadedLead,
      loadedDeal,
      loadedContacts,
      loadedDeals,
    ] = await Promise.all([
      loaders.userLoader.load({ orgId: orgA.id, id: orgA.userId }),
      loaders.organizationLoader.load(orgA.id),
      loaders.companyLoader.load({ orgId: orgA.id, id: company.id }),
      loaders.contactLoader.load({ orgId: orgA.id, id: contact.id }),
      loaders.leadLoader.load({ orgId: orgA.id, id: lead.id }),
      loaders.dealLoader.load({ orgId: orgA.id, id: deal.id }),
      loaders.contactsByCompanyLoader.load({ orgId: orgA.id, id: company.id }),
      loaders.dealsByCompanyLoader.load({ orgId: orgA.id, id: company.id }),
    ]);
    expect([
      loadedUser,
      loadedOrganization,
      loadedCompany,
      loadedContact,
      loadedLead,
      loadedDeal,
    ]).toEqual([null, null, null, null, null, null]);
    expect(loadedContacts).toEqual([]);
    expect(loadedDeals).toEqual([]);

    const exportResponse = await request(harness.runtime.app)
      .get("/api/v1/leads/export")
      .set("Authorization", `Bearer ${orgB.token}`);
    expect(exportResponse.status).toBe(200);
    expect(exportResponse.text).not.toContain(tenantEmail);

    const importResponse = await importCsv(
      harness,
      orgB,
      csvDocument([
        ["Tenant", "Copied", "", tenantEmail, tenantPhone, "NEW", "WEBSITE", "0", "", "", ""],
      ]),
      "SKIP",
    );
    expect(importResponse.status).toBe(200);
    expect(importResponse.body).toMatchObject({ created: 1, skipped: 0, merged: 0, failed: 0 });
    expect(
      await harness.prisma.lead.count({
        where: { organizationId: orgB.id, normalizedEmail: tenantEmail },
      }),
    ).toBe(1);
    await expect(
      harness.prisma.lead.findUniqueOrThrow({ where: { id: lead.id } }),
    ).resolves.toMatchObject({
      organizationId: orgA.id,
      firstName: "Tenant",
      version: 1,
      deletedAt: null,
      convertedAt: null,
    });
  });

  it("runs the full 3-step S3 CSV import pipeline with BOM, dedup, MERGE/SKIP, and formula-safe errors", async () => {
    await harness.prisma.organizationSettings.update({
      where: { organizationId: orgA.id },
      data: { defaultPhoneCountry: "BD" },
    });

    const existingEmail = `s3-merge-${randomUUID()}@example.com`;
    const existingLead = await createLead(harness, orgA, {
      firstName: "S3",
      lastName: "Existing",
      email: existingEmail,
      phone: "+8801712345678",
    });

    const skipEmail = `s3-skip-${randomUUID()}@example.com`;
    await createLead(harness, orgA, {
      firstName: "S3",
      lastName: "SkipMe",
      email: skipEmail,
    });

    const cleanEmail = `s3-clean-${randomUUID()}@example.com`;
    const csvWithBom =
      "\uFEFF" +
      csvRow(CSV_COLUMNS) +
      "\n" +
      [
        csvRow([
          "S3",
          "Merged",
          "Dhaka Corp",
          "",
          "01712345678",
          "NEW",
          "WEBSITE",
          "80",
          "5000.00",
          "enriched",
          "",
        ]),
        csvRow(["S3", "Skipped", "", skipEmail, "", "NEW", "WEBSITE", "0", "", "", ""]),
        csvRow([
          "S3",
          "Clean",
          "Fresh Co",
          cleanEmail,
          "",
          "QUALIFIED",
          "REFERRAL",
          "55",
          "",
          "",
          "",
        ]),
        csvRow(["S3", "IntraDup", "", cleanEmail, "", "NEW", "WEBSITE", "0", "", "", ""]),
        csvRow(["=CMD|bad", "Invalid", "", "not-an-email", "", "NEW", "WEBSITE", "0", "", "", ""]),
      ].join("\r\n") +
      "\r\n";

    const inspectRes = await request(harness.runtime.app)
      .post("/api/v1/leads/import/inspect")
      .set("Authorization", `Bearer ${orgA.token}`)
      .attach("file", Buffer.from(csvWithBom, "utf8"), "leads-bom.csv");
    expect(inspectRes.status).toBe(200);
    expect(inspectRes.body.headers).toEqual(CSV_COLUMNS);
    expect(inspectRes.body.sampleRows).toHaveLength(5);
    expect(typeof inspectRes.body.storageKey).toBe("string");

    const parseRes = await request(harness.runtime.app)
      .post("/api/v1/leads/import/parse")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        storageKey: inspectRes.body.storageKey,
        originalFilename: "leads-bom.csv",
      });
    expect(parseRes.status).toBe(201);
    expect(parseRes.body).toMatchObject({
      totalRows: 5,
      readyRows: 3,
      failedRows: 2,
    });

    const jobId = parseRes.body.jobId as string;
    const commitRes = await request(harness.runtime.app)
      .post(`/api/v1/leads/import/${jobId}/commit`)
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        resolutions: [
          { rowNumber: 2, resolution: "MERGE" },
          { rowNumber: 3, resolution: "SKIP" },
          { rowNumber: 4, resolution: "INSERT" },
        ],
      });
    expect(commitRes.status).toBe(200);
    expect(commitRes.body).toMatchObject({
      jobId,
      status: "COMPLETED",
      totalRows: 5,
      createdRows: 1,
      skippedRows: 1,
      mergedRows: 1,
      failedRows: 2,
    });
    expect(commitRes.body.errorReportStorageKey).toBeTruthy();

    const mergedLead = await harness.prisma.lead.findUniqueOrThrow({
      where: { id: existingLead.id },
    });
    expect(mergedLead).toMatchObject({
      companyName: "Dhaka Corp",
      score: 80,
      scoreTier: "HOT",
      notes: "enriched",
    });

    const errorsRes = await request(harness.runtime.app)
      .get(`/api/v1/leads/import/${jobId}/errors`)
      .set("Authorization", `Bearer ${orgA.token}`);
    expect(errorsRes.status).toBe(200);
    expect(errorsRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(errorsRes.text).toContain("Duplicate of import row 4");
    expect(errorsRes.text).toContain('"{""email"":""not-an-email""');
    expect(errorsRes.text).toContain('""firstName"":""=CMD|bad""');
  });

  it("enforces repVisibilityScope, conversion guards, Contact P2002->409, URL safety, and Phase 1 hooks", async () => {
    const repA = await harness.prisma.user.create({
      data: {
        organizationId: orgA.id,
        email: `repa-${randomUUID()}@example.com`,
        normalizedEmail: `repa-${randomUUID()}@example.com`,
        fullName: "Rep A",
        role: "REP",
        status: "ACTIVE",
      },
    });
    const repB = await harness.prisma.user.create({
      data: {
        organizationId: orgA.id,
        email: `repb-${randomUUID()}@example.com`,
        normalizedEmail: `repb-${randomUUID()}@example.com`,
        fullName: "Rep B",
        role: "REP",
        status: "ACTIVE",
      },
    });

    await harness.prisma.organizationSettings.update({
      where: { organizationId: orgA.id },
      data: { repVisibilityScope: "OWN_ASSIGNED" },
    });

    const loginEmail = `rep-login-${randomUUID()}@example.com`;
    const inviteRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($input: InviteUserInput!) { inviteUser(input: $input) { id } }`,
        variables: { input: { email: loginEmail, role: "REP" } },
      });
    expect(inviteRes.body.errors).toBeUndefined();

    // Direct service verification for OWN_ASSIGNED defaulting & visibility isolation
    const repAActor = {
      userId: repA.id,
      organizationId: orgA.id,
      role: "REP" as const,
      email: repA.email,
    };
    const repBActor = {
      userId: repB.id,
      organizationId: orgA.id,
      role: "REP" as const,
      email: repB.email,
    };
    const createdByRepA = await harness.runtime.services.leadService.createLead(repAActor, {
      firstName: "Private",
      lastName: "RepALead",
      status: "NEW",
      source: "WEBSITE",
    });
    expect(createdByRepA.lead.ownerId).toBe(repA.id);
    await expect(
      harness.runtime.services.leadService.getLeadById(repBActor, createdByRepA.lead.id),
    ).rejects.toThrow();

    // Activities read uses ACTIVITIES_READ
    const createdActivity = await harness.runtime.services.activityService.create(repAActor, {
      type: "NOTE",
      subject: "Follow-up note",
      leadId: createdByRepA.lead.id,
    });
    const listActivities = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `query($filter: ActivityFilterInput) { activities(filter: $filter) { items { id subject } } }`,
        variables: { filter: { leadId: createdByRepA.lead.id } },
      });
    expect(listActivities.body.errors).toBeUndefined();
    expect(
      listActivities.body.data.activities.items.some(
        (a: { id: string }) => a.id === createdActivity.id,
      ),
    ).toBe(true);

    // Closed stage rejected on convertLeadToDeal
    const closedStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: orgA.id, isActive: true, isClosed: true },
      select: { id: true },
    });
    const rejectClosedRes = await request(harness.runtime.app)
      .post(`/api/v1/leads/${createdByRepA.lead.id}/convert`)
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({ stageId: closedStage.id });
    expect(rejectClosedRes.status).toBe(400);

    // Existing Company/Contact conversion & Activity migration + DealStageHistory
    const existingCompany = await harness.runtime.services.companyService.create(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      { name: `Explicit Co ${randomUUID()}` },
    );
    const convertLead = await createLead(harness, orgA, {
      firstName: "Explicit",
      lastName: "Convert",
      companyName: "Ignored Auto Name",
      email: `explicit-${randomUUID()}@example.com`,
      phone: "+8801711112222",
    });
    const convActivity = await harness.runtime.services.activityService.create(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      { type: "CALL", subject: "Discovery call", leadId: convertLead.id },
    );
    const convertRes = await request(harness.runtime.app)
      .post(`/api/v1/leads/${convertLead.id}/convert`)
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({ existingCompanyId: existingCompany.id });
    expect(convertRes.status).toBe(201);
    expect(convertRes.body.companyId).toBe(existingCompany.id);
    const migratedActivity = await harness.prisma.activity.findUniqueOrThrow({
      where: { id: convActivity.id },
    });
    expect(migratedActivity.dealId).toBe(convertRes.body.deal.id);
    expect(migratedActivity.companyId).toBe(existingCompany.id);
    expect(
      await harness.prisma.dealStageHistory.count({
        where: { organizationId: orgA.id, dealId: convertRes.body.deal.id },
      }),
    ).toBe(1);
    expect(
      await harness.prisma.activity.count({
        where: { organizationId: orgA.id, dealId: convertRes.body.deal.id, type: "SYSTEM" },
      }),
    ).toBe(1);

    // Unsafe URL rejected on Company.website
    const unsafeUrlRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($input: CreateCompanyInput!) { createCompany(input: $input) { id } }`,
        variables: { input: { name: "Bad URL Co", website: "javascript:alert(1)" } },
      });
    expect(unsafeUrlRes.body.errors).toBeDefined();

    // Duplicate Contact email maps P2002 -> 409 CONFLICT
    const dupContactEmail = `dup-contact-${randomUUID()}@example.com`;
    const recycleCompany = await harness.runtime.services.companyService.create(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      { name: `Recycle Co ${randomUUID()}` },
    );
    const firstContact = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($input: CreateContactInput!) { createContact(input: $input) { id } }`,
        variables: {
          input: {
            firstName: "First",
            lastName: "Contact",
            email: dupContactEmail,
            companyId: recycleCompany.id,
          },
        },
      });
    expect(firstContact.body.errors).toBeUndefined();
    const secondContact = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($input: CreateContactInput!) { createContact(input: $input) { id } }`,
        variables: { input: { firstName: "Second", lastName: "Contact", email: dupContactEmail } },
      });
    expect(secondContact.body.errors[0].extensions.httpStatus).toBe(409);

    // Recycle Bin blocks restoring Contact when parent Company is soft-deleted
    await harness.runtime.services.contactService.softDelete(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      firstContact.body.data.createContact.id,
      1,
    );
    await harness.runtime.services.companyService.softDelete(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      recycleCompany.id,
      1,
    );
    const restoreBlockedRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($entityType: RecycleBinEntityType!, $id: UUID!) { restoreSoftDeletedRecord(entityType: $entityType, id: $id) { id } }`,
        variables: { entityType: "CONTACT", id: firstContact.body.data.createContact.id },
      });
    expect(restoreBlockedRes.body.errors[0].extensions.httpStatus).toBe(409);

    // Phase 1 PortfolioReassignmentRegistry reassigns active Lead & open Deal on deactivateUser
    const openDeal = await harness.runtime.services.dealService.create(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      { title: `Hook Deal ${randomUUID()}`, value: "2500.00", stageId: stageAId, ownerId: repA.id },
    );
    const deactivateRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($uid: UUID!, $to: UUID) { deactivateUser(userId: $uid, reassignToUserId: $to) { reassignedCount } }`,
        variables: { uid: repA.id, to: repB.id },
      });
    expect(deactivateRes.body.errors).toBeUndefined();
    expect(deactivateRes.body.data.deactivateUser.reassignedCount).toBeGreaterThanOrEqual(2);
    const reassignedLead = await harness.prisma.lead.findUniqueOrThrow({
      where: { id: createdByRepA.lead.id },
    });
    const reassignedDeal = await harness.prisma.deal.findUniqueOrThrow({
      where: { id: openDeal.id },
    });
    expect(reassignedLead.ownerId).toBe(repB.id);
    expect(reassignedDeal.ownerId).toBe(repB.id);
    expect(
      await harness.prisma.leadOwnershipHistory.count({
        where: { leadId: createdByRepA.lead.id, assignmentMode: "REASSIGN_ON_DEACTIVATE" },
      }),
    ).toBe(1);

    // Phase 1 StageDealMigrationRegistry blocks & migrates active Deals on deactivatePipelineStage
    const customStageRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($input: CreatePipelineStageInput!) { createPipelineStage(input: $input) { id } }`,
        variables: {
          input: {
            name: `Temp Stage ${randomUUID().slice(0, 6)}`,
            slug: `temp-stage-${randomUUID().slice(0, 6)}`,
            winProbability: "40",
            color: "#3b82f6",
          },
        },
      });
    expect(customStageRes.body.errors).toBeUndefined();
    const tempStageId = customStageRes.body.data.createPipelineStage.id as string;
    const stageDeal = await harness.runtime.services.dealService.create(
      { userId: orgA.userId, organizationId: orgA.id, role: "ADMIN", email: "admin@a.test" },
      { title: `Stage Hook Deal ${randomUUID()}`, value: "1000.00", stageId: tempStageId },
    );
    const blockedDeact = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($id: UUID!) { deactivatePipelineStage(stageId: $id) { stage { id } } }`,
        variables: { id: tempStageId },
      });
    expect(blockedDeact.body.errors[0].extensions.httpStatus).toBe(409);

    const migratedDeact = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation($id: UUID!, $to: UUID) { deactivatePipelineStage(stageId: $id, migrateDealsToStageId: $to) { migratedDealCount } }`,
        variables: { id: tempStageId, to: stageAId },
      });
    expect(migratedDeact.body.errors).toBeUndefined();
    expect(migratedDeact.body.data.deactivatePipelineStage.migratedDealCount).toBe(1);
    const movedDeal = await harness.prisma.deal.findUniqueOrThrow({ where: { id: stageDeal.id } });
    expect(movedDeal.stageId).toBe(stageAId);
  });
});
