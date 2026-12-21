import { randomUUID } from "node:crypto";
import { writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import argon2 from "argon2";
import { disconnectPrisma } from "@bizpilot/database";
import { ErrorCode, ForbiddenError, type UserRole } from "@bizpilot/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

const VALID_PDF_BUFFER = Buffer.from(
  "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n",
  "utf8",
);

// Minimal PE/DOS MZ header for executable magic-byte spoofing test
const SPOOFED_EXE_BUFFER = Buffer.concat([
  Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]),
  Buffer.alloc(64, 0x00),
]);

const SPOOFED_HTML_BUFFER = Buffer.from(
  "<!doctype html><html><body><script>alert('xss')</script></body></html>",
  "utf8",
);

const SVG_BUFFER = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
  "utf8",
);

const DELAYED_HTML_BUFFER = Buffer.from(
  `${"a".repeat(4500)}\n<script>alert("delayed-xss")</script>\n`,
  "utf8",
);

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

describe("Phase 3 Attachments REST & GraphQL", () => {
  let harness: LiveTestHarness;

  beforeAll(async () => {
    harness = await createLiveTestHarness({
      envOverrides: {
        MAX_ATTACHMENT_BYTES: "16384",
      },
    });
  }, 60_000);

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
    await disconnectPrisma();
  });

  it("rejects spoofed .exe, .html, SVG, delayed HTML (>4096 bytes), and oversized uploads (400)", async () => {
    const org = await registerOrganization(harness, "AttachmentSecurityOrg");
    const company = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Security Co",
        normalizedName: "security co",
        ownerId: org.userId,
      },
    });

    const exeRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", SPOOFED_EXE_BUFFER, {
        filename: "invoice.pdf",
        contentType: "application/pdf",
      });
    expect(exeRes.status).toBe(400);

    const htmlAsPdfRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", SPOOFED_HTML_BUFFER, {
        filename: "report.pdf",
        contentType: "application/pdf",
      });
    expect(htmlAsPdfRes.status).toBe(400);

    const htmlAsTxtRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", SPOOFED_HTML_BUFFER, {
        filename: "notes.txt",
        contentType: "text/plain",
      });
    expect(htmlAsTxtRes.status).toBe(400);

    const svgRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", SVG_BUFFER, {
        filename: "diagram.svg",
        contentType: "image/svg+xml",
      });
    expect(svgRes.status).toBe(400);

    const svgAsTxtRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", SVG_BUFFER, {
        filename: "diagram.txt",
        contentType: "text/plain",
      });
    expect(svgAsTxtRes.status).toBe(400);

    const delayedHtmlTxtRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", DELAYED_HTML_BUFFER, {
        filename: "delayed.txt",
        contentType: "text/plain",
      });
    expect(delayedHtmlTxtRes.status).toBe(400);

    const delayedHtmlCsvRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", DELAYED_HTML_BUFFER, {
        filename: "delayed.csv",
        contentType: "text/csv",
      });
    expect(delayedHtmlCsvRes.status).toBe(400);

    const oversizedBuffer = Buffer.concat([VALID_PDF_BUFFER, Buffer.alloc(17000, 0x20)]);
    const oversizedRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", oversizedBuffer, {
        filename: "huge.pdf",
        contentType: "application/pdf",
      });
    expect(oversizedRes.status).toBe(400);

    // Negative: role without ATTACHMENTS_WRITE is rejected by AttachmentService
    const tempPath = path.join(tmpdir(), `bizpilot-perm-test-${randomUUID()}.pdf`);
    await writeFile(tempPath, VALID_PDF_BUFFER);
    try {
      await expect(
        harness.runtime.services.attachmentService.uploadAttachment(
          {
            userId: org.userId,
            organizationId: org.id,
            role: "UNPRIVILEGED" as unknown as UserRole,
            email: "no-perm@example.com",
          },
          {
            tempFilePath: tempPath,
            originalFilename: "perm.pdf",
            sizeBytes: VALID_PDF_BUFFER.length,
            claimedMimeType: "application/pdf",
            companyId: company.id,
          },
        ),
      ).rejects.toBeInstanceOf(ForbiddenError);
    } finally {
      await rm(tempPath, { force: true });
    }
  });

  it("hides storageKey, enforces RBAC/cross-tenant/activity-parent visibility, and soft-deletes", async () => {
    const orgA = await registerOrganization(harness, "AttachmentOrgA");
    const orgB = await registerOrganization(harness, "AttachmentOrgB");

    const openStageA = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: orgA.id, isClosed: false },
      orderBy: { order: "asc" },
    });

    const companyA = await harness.prisma.company.create({
      data: {
        organizationId: orgA.id,
        name: "OrgA Co",
        normalizedName: "orga co",
        ownerId: orgA.userId,
      },
    });

    // Successful upload against MinIO (storageKey is NOT exposed in response)
    const uploadRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${orgA.token}`)
      .field("companyId", companyA.id)
      .attach("file", VALID_PDF_BUFFER, {
        filename: "proposal.pdf",
        contentType: "application/pdf",
      });

    expect(uploadRes.status, JSON.stringify(uploadRes.body)).toBe(201);
    const attachmentId = uploadRes.body.id as string;
    expect(uploadRes.body.storageKey).toBeUndefined();
    expect(uploadRes.body.mimeType).toBe("application/pdf");

    const dbRecord = await harness.prisma.attachment.findUniqueOrThrow({
      where: { id: attachmentId },
    });
    expect(dbRecord.storageKey).toMatch(new RegExp(`^orgs/${orgA.id}/attachments/`));

    // Successful download round-trip with security headers
    const downloadRes = await request(harness.runtime.app)
      .get(`/api/v1/attachments/${attachmentId}/download`)
      .set("Authorization", `Bearer ${orgA.token}`);

    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers["content-disposition"]).toContain(
      'attachment; filename="proposal.pdf"',
    );
    expect(downloadRes.headers["x-content-type-options"]).toBe("nosniff");
    expect(downloadRes.headers["content-type"]).toContain("application/pdf");
    expect(Buffer.from(downloadRes.body).equals(VALID_PDF_BUFFER)).toBe(true);

    // Cross-tenant download returns 404 without leaking existence
    const crossTenantRes = await request(harness.runtime.app)
      .get(`/api/v1/attachments/${attachmentId}/download`)
      .set("Authorization", `Bearer ${orgB.token}`);
    expect(crossTenantRes.status).toBe(404);

    // repVisibilityScope = OWN_ASSIGNED blocks REP from uploading to or downloading Admin's company attachment
    await harness.prisma.organizationSettings.update({
      where: { organizationId: orgA.id },
      data: { repVisibilityScope: "OWN_ASSIGNED" },
    });
    const repEmail = `rep-att-${randomUUID().slice(0, 8)}@example.com`;
    const repUser = await harness.prisma.user.create({
      data: {
        organizationId: orgA.id,
        email: repEmail,
        normalizedEmail: repEmail,
        passwordHash: await argon2.hash("Password123!"),
        fullName: "Rep Attachment",
        role: "REP",
        status: "ACTIVE",
      },
    });
    const repLogin = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email: repEmail, password: "Password123!" });
    expect(repLogin.status).toBe(200);
    const repToken = repLogin.body.accessToken as string;

    const repDownloadRes = await request(harness.runtime.app)
      .get(`/api/v1/attachments/${attachmentId}/download`)
      .set("Authorization", `Bearer ${repToken}`);
    expect(repDownloadRes.status).toBe(404);

    const repUploadRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${repToken}`)
      .field("companyId", companyA.id)
      .attach("file", VALID_PDF_BUFFER, {
        filename: "rep-blocked.pdf",
        contentType: "application/pdf",
      });
    expect(repUploadRes.status).toBe(404);

    // Activity attachment visibility checks the activity's PARENT entity, not actorId:
    // REP CAN access an attachment on a Manager/Admin's activity attached to the REP's own deal.
    const repDeal = await harness.prisma.deal.create({
      data: {
        organizationId: orgA.id,
        companyId: companyA.id,
        stageId: openStageA.id,
        title: "Rep Own Deal",
        value: "1000.00",
        currency: "USD",
        status: "OPEN",
        ownerId: repUser.id,
      },
    });
    const otherDeal = await harness.prisma.deal.create({
      data: {
        organizationId: orgA.id,
        companyId: companyA.id,
        stageId: openStageA.id,
        title: "Admin Deal",
        value: "5000.00",
        currency: "USD",
        status: "OPEN",
        ownerId: orgA.userId,
      },
    });
    const managerActivityOnRepDeal = await harness.prisma.activity.create({
      data: {
        organizationId: orgA.id,
        type: "NOTE",
        subject: "Manager coaching on Rep deal",
        actorId: orgA.userId,
        authorId: orgA.userId,
        dealId: repDeal.id,
      },
    });
    const managerActivityOnOtherDeal = await harness.prisma.activity.create({
      data: {
        organizationId: orgA.id,
        type: "NOTE",
        subject: "Manager note on Admin deal",
        actorId: orgA.userId,
        authorId: orgA.userId,
        dealId: otherDeal.id,
      },
    });

    const uploadOnRepDealAct = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${orgA.token}`)
      .field("activityId", managerActivityOnRepDeal.id)
      .attach("file", VALID_PDF_BUFFER, {
        filename: "coaching.pdf",
        contentType: "application/pdf",
      });
    expect(uploadOnRepDealAct.status).toBe(201);

    const repAccessManagerActAttachment = await request(harness.runtime.app)
      .get(`/api/v1/attachments/${uploadOnRepDealAct.body.id}/download`)
      .set("Authorization", `Bearer ${repToken}`);
    expect(repAccessManagerActAttachment.status).toBe(200);

    const uploadOnOtherDealAct = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${orgA.token}`)
      .field("activityId", managerActivityOnOtherDeal.id)
      .attach("file", VALID_PDF_BUFFER, {
        filename: "secret-deal.pdf",
        contentType: "application/pdf",
      });
    expect(uploadOnOtherDealAct.status).toBe(201);

    const repBlockedOtherDealActAttachment = await request(harness.runtime.app)
      .get(`/api/v1/attachments/${uploadOnOtherDealAct.body.id}/download`)
      .set("Authorization", `Bearer ${repToken}`);
    expect(repBlockedOtherDealActAttachment.status).toBe(404);

    // Negative: REP cannot softDeleteAttachment (lacks ATTACHMENTS_DELETE -> FORBIDDEN)
    const repDeleteRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${repToken}`)
      .send({
        query: `mutation SoftDeleteAttachment($id: UUID!) { softDeleteAttachment(id: $id) { id } }`,
        variables: { id: uploadOnRepDealAct.body.id },
      });
    expect(repDeleteRes.body.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    // Negative: Cross-tenant ADMIN cannot softDeleteAttachment (NOT_FOUND)
    const crossTenantDeleteRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgB.token}`)
      .send({
        query: `mutation SoftDeleteAttachment($id: UUID!) { softDeleteAttachment(id: $id) { id } }`,
        variables: { id: attachmentId },
      });
    expect(crossTenantDeleteRes.body.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    // GraphQL softDeleteAttachment by orgA ADMIN sets deletedAt, deletedById, and writes AuditLog
    const deleteRes = await request(harness.runtime.app)
      .post("/graphql")
      .set("Authorization", `Bearer ${orgA.token}`)
      .send({
        query: `mutation SoftDeleteAttachment($id: UUID!) { softDeleteAttachment(id: $id) { id deletedAt } }`,
        variables: { id: attachmentId },
      });
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.errors).toBeUndefined();
    expect(deleteRes.body.data.softDeleteAttachment.id).toBe(attachmentId);

    const deletedRecord = await harness.prisma.attachment.findUniqueOrThrow({
      where: { id: attachmentId },
    });
    expect(deletedRecord.deletedAt).not.toBeNull();
    expect(deletedRecord.deletedById).toBe(orgA.userId);

    const auditCount = await harness.prisma.auditLog.count({
      where: {
        organizationId: orgA.id,
        entityType: "ATTACHMENT",
        entityId: attachmentId,
        action: "ATTACHMENT_SOFT_DELETED",
      },
    });
    expect(auditCount).toBe(1);
  });
});
