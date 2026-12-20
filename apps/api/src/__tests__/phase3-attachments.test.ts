import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { disconnectPrisma } from "@bizpilot/database";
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
        MAX_ATTACHMENT_BYTES: "2048",
      },
    });
  }, 60_000);

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
    await disconnectPrisma();
  });

  it("rejects spoofed .exe and .html renamed to .pdf (400) and oversized uploads (400)", async () => {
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

    const oversizedBuffer = Buffer.concat([VALID_PDF_BUFFER, Buffer.alloc(3000, 0x20)]);
    const oversizedRes = await request(harness.runtime.app)
      .post("/api/v1/attachments")
      .set("Authorization", `Bearer ${org.token}`)
      .field("companyId", company.id)
      .attach("file", oversizedBuffer, {
        filename: "huge.pdf",
        contentType: "application/pdf",
      });
    expect(oversizedRes.status).toBe(400);
  });

  it("uploads and downloads from MinIO, isolates cross-tenant downloads (404), enforces repVisibilityScope, and soft-deletes", async () => {
    const orgA = await registerOrganization(harness, "AttachmentOrgA");
    const orgB = await registerOrganization(harness, "AttachmentOrgB");

    const companyA = await harness.prisma.company.create({
      data: {
        organizationId: orgA.id,
        name: "OrgA Co",
        normalizedName: "orga co",
        ownerId: orgA.userId,
      },
    });

    // Successful upload against MinIO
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
    expect(uploadRes.body.storageKey).toMatch(new RegExp(`^orgs/${orgA.id}/attachments/`));
    expect(uploadRes.body.mimeType).toBe("application/pdf");

    // Successful download round-trip with security headers
    const downloadRes = await request(harness.runtime.app)
      .get(`/api/v1/attachments/${attachmentId}/download`)
      .set("Authorization", `Bearer ${orgA.token}`);

    expect(downloadRes.status).toBe(200);
    expect(downloadRes.headers["content-disposition"]).toContain('attachment; filename="proposal.pdf"');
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
    await harness.prisma.user.create({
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

    // GraphQL softDeleteAttachment sets deletedAt, deletedById, and writes AuditLog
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
