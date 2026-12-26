import { randomUUID } from "node:crypto";
import { disconnectPrisma } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

describe("Bulk CSV Import (1000+ rows)", () => {
  let harness: LiveTestHarness;
  let token: string;
  let organizationId: string;
  let userId: string;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
    const suffix = randomUUID().slice(0, 8);
    const response = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: `Bulk CSV Org ${suffix}`,
        fullName: "Bulk CSV Admin",
        email: `bulk-csv-${suffix}@example.com`,
        password: "Password123!",
      });
    expect(response.status, JSON.stringify(response.body)).toBe(201);
    token = response.body.accessToken as string;
    organizationId = response.body.organization.id as string;
    userId = response.body.user.id as string;
  });

  afterAll(async () => {
    await harness?.close();
    await disconnectPrisma();
  });

  it("imports 1,500+ leads in a single batch without transaction timeout and supports default status/source", async () => {
    const rowCount = 1500;
    const prefix = randomUUID().slice(0, 8);
    const lines = ["firstName,lastName,email,companyName,jobTitle"];
    for (let i = 1; i <= rowCount; i += 1) {
      lines.push(`Bulk${i},Lead${i},bulk-${prefix}-${i}@example.com,Company ${i},Director`);
    }
    const csvBuffer = Buffer.from(lines.join("\n"), "utf8");

    const inspectRes = await request(harness.runtime.app)
      .post("/api/v1/leads/import/inspect")
      .set("Authorization", `Bearer ${token}`)
      .attach("file", csvBuffer, "bulk-1500.csv");
    expect(inspectRes.status, JSON.stringify(inspectRes.body)).toBe(200);
    expect(inspectRes.body.headers).toEqual([
      "firstName",
      "lastName",
      "email",
      "companyName",
      "jobTitle",
    ]);

    const parseRes = await request(harness.runtime.app)
      .post("/api/v1/leads/import/parse")
      .set("Authorization", `Bearer ${token}`)
      .send({
        storageKey: inspectRes.body.storageKey,
        originalFilename: "bulk-1500.csv",
      });
    expect(parseRes.status, JSON.stringify(parseRes.body)).toBe(201);
    expect(parseRes.body).toMatchObject({
      totalRows: rowCount,
      readyRows: rowCount,
      failedRows: 0,
    });

    const jobId = parseRes.body.jobId as string;
    const commitRes = await request(harness.runtime.app)
      .post(`/api/v1/leads/import/${jobId}/commit`)
      .set("Authorization", `Bearer ${token}`)
      .send({ resolutions: [] });
    expect(commitRes.status, JSON.stringify(commitRes.body)).toBe(200);
    expect(commitRes.body).toMatchObject({
      jobId,
      status: "COMPLETED",
      totalRows: rowCount,
      processedRows: rowCount,
      createdRows: rowCount,
      skippedRows: 0,
      mergedRows: 0,
      failedRows: 0,
    });

    const createdCount = await harness.prisma.lead.count({
      where: {
        organizationId,
        deletedAt: null,
        normalizedEmail: { startsWith: `bulk-${prefix}-` },
      },
    });
    expect(createdCount).toBe(rowCount);

    const auditCount = await harness.prisma.auditLog.count({
      where: {
        organizationId,
        action: "LEAD_CREATED_FROM_IMPORT",
        actorId: userId,
      },
    });
    expect(auditCount).toBe(rowCount);

    // Re-importing a subset with defaultDuplicateResolution = "MERGE" updates existing records cleanly
    const mergeCsv = Buffer.from(
      [
        "firstName,lastName,email,companyName,status,source,score,notes",
        `Bulk1,Lead1,bulk-${prefix}-1@example.com,Updated Co 1,new,website,90,Merged in bulk`,
        `Bulk2,Lead2,bulk-${prefix}-2@example.com,Updated Co 2,contacted,cold call,70,Merged 2`,
      ].join("\n"),
      "utf8",
    );
    const mergeInspect = await request(harness.runtime.app)
      .post("/api/v1/leads/import/inspect")
      .set("Authorization", `Bearer ${token}`)
      .attach("file", mergeCsv, "merge-2.csv");
    expect(mergeInspect.status).toBe(200);

    const mergeParse = await request(harness.runtime.app)
      .post("/api/v1/leads/import/parse")
      .set("Authorization", `Bearer ${token}`)
      .send({ storageKey: mergeInspect.body.storageKey, originalFilename: "merge-2.csv" });
    expect(mergeParse.status).toBe(201);

    const mergeCommit = await request(harness.runtime.app)
      .post(`/api/v1/leads/import/${mergeParse.body.jobId as string}/commit`)
      .set("Authorization", `Bearer ${token}`)
      .send({ defaultDuplicateResolution: "MERGE", resolutions: [] });
    expect(mergeCommit.status).toBe(200);
    expect(mergeCommit.body).toMatchObject({
      status: "COMPLETED",
      createdRows: 0,
      mergedRows: 2,
      skippedRows: 0,
      failedRows: 0,
    });
  }, 60_000);
});
