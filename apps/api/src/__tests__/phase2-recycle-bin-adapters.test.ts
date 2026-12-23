import { ConflictError } from "@bizpilot/shared";
import type { BizPilotPrismaClient, Prisma } from "@bizpilot/database";
import { describe, expect, it, vi } from "vitest";
import type { AuthContext } from "../types/express.d.js";
import { registerPhase2RecycleBinAdapters } from "../modules/audit-recycle/recycle-bin.adapters.js";
import { RecycleBinRegistry } from "../modules/audit-recycle/recycle-bin.service.js";

const organizationId = "org-1";
const leadId = "lead-1";
const deletedAt = new Date("2026-01-01T00:00:00.000Z");
const actor: AuthContext = {
  userId: "user-1",
  organizationId,
  role: "ADMIN",
  email: "admin@example.com",
};

function createLeadRecord() {
  return {
    id: leadId,
    firstName: "Ada",
    lastName: "Lovelace",
    companyName: "Analytical Engines",
    email: "ada@example.com",
    status: "NEW",
    source: "WEBSITE",
    score: 0,
    ownerId: null,
    deletedAt,
    deletedById: "deleter-1",
    version: 3,
  };
}

describe("Phase 2 Recycle Bin adapters", () => {
  it("registers each CRM adapter once", () => {
    const registry = new RecycleBinRegistry();

    registerPhase2RecycleBinAdapters(registry);
    registerPhase2RecycleBinAdapters(registry);

    expect(registry.listRegisteredTypes()).toEqual([
      "LEAD",
      "CONTACT",
      "COMPANY",
      "DEAL",
      "TASK",
      "CATALOG_ITEM",
      "QUOTATION",
      "EMAIL_TEMPLATE",
    ]);
  });

  it("lists and restores leads within the organization using optimistic version checks and deletedById", async () => {
    const record = createLeadRecord();
    const count = vi.fn().mockResolvedValue(1);
    const findMany = vi.fn().mockResolvedValue([record]);
    const findFirst = vi.fn().mockResolvedValue(record);
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const prisma = {
      lead: { count, findMany },
    } as unknown as BizPilotPrismaClient;
    const tx = {
      lead: { findFirst, updateMany },
    } as unknown as Prisma.TransactionClient;
    const registry = new RecycleBinRegistry();
    registerPhase2RecycleBinAdapters(registry);
    const adapter = registry.get("LEAD");

    expect(adapter).toBeDefined();
    const page = await adapter!.listDeleted(prisma, organizationId, 1, 10);
    expect(page.items[0]).toMatchObject({
      id: leadId,
      displayName: "Ada Lovelace",
      subtitle: "Analytical Engines",
      entityType: "LEAD",
      deletedById: "deleter-1",
    });
    expect(count).toHaveBeenCalledWith({
      where: { organizationId, deletedAt: { not: null } },
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId, deletedAt: { not: null } },
        skip: 0,
        take: 10,
      }),
    );

    const restored = await adapter!.restore(tx, organizationId, leadId, actor);
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: leadId, organizationId, deletedAt: { not: null } },
      }),
    );
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: leadId, organizationId, deletedAt: { not: null }, version: 3 },
      data: { deletedAt: null, deletedById: null, version: { increment: 1 } },
    });
    expect(restored).toEqual({
      displayName: "Ada Lovelace",
      beforeJson: { deletedAt: deletedAt.toISOString(), deletedById: "deleter-1", version: 3 },
      afterJson: { deletedAt: null, deletedById: null, version: 4 },
    });
  });

  it("blocks restoring a contact while its parent company is deleted", async () => {
    const contactRecord = {
      id: "contact-1",
      firstName: "Grace",
      lastName: "Hopper",
      email: "grace@example.com",
      jobTitle: "CTO",
      companyId: "company-deleted",
      ownerId: null,
      deletedAt,
      deletedById: "deleter-1",
      version: 2,
    };
    const tx = {
      contact: { findFirst: vi.fn().mockResolvedValue(contactRecord) },
      company: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as Prisma.TransactionClient;
    const registry = new RecycleBinRegistry();
    registerPhase2RecycleBinAdapters(registry);

    await expect(
      registry.get("CONTACT")!.restore(tx, organizationId, "contact-1", actor),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("blocks restoring a deal while its pipeline stage is inactive", async () => {
    const dealRecord = {
      id: "deal-1",
      title: "Enterprise Expansion",
      value: { toString: () => "5000.00" },
      currency: "USD",
      status: "OPEN",
      stageId: "stage-inactive",
      companyId: null,
      contactId: null,
      ownerId: null,
      deletedAt,
      deletedById: "deleter-1",
      version: 2,
    };
    const tx = {
      deal: { findFirst: vi.fn().mockResolvedValue(dealRecord) },
      pipelineStage: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as Prisma.TransactionClient;
    const registry = new RecycleBinRegistry();
    registerPhase2RecycleBinAdapters(registry);

    await expect(
      registry.get("DEAL")!.restore(tx, organizationId, "deal-1", actor),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("reports a conflict when an optimistic restore update loses a race", async () => {
    const findFirst = vi.fn().mockResolvedValue(createLeadRecord());
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const tx = {
      lead: { findFirst, updateMany },
    } as unknown as Prisma.TransactionClient;
    const registry = new RecycleBinRegistry();
    registerPhase2RecycleBinAdapters(registry);

    await expect(
      registry.get("LEAD")!.restore(tx, organizationId, leadId, actor),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("permanently purges only the tenant-scoped soft-deleted version", async () => {
    const record = createLeadRecord();
    const findFirst = vi.fn().mockResolvedValue(record);
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const tx = {
      lead: { findFirst, deleteMany },
    } as unknown as Prisma.TransactionClient;
    const registry = new RecycleBinRegistry();
    registerPhase2RecycleBinAdapters(registry);

    const purged = await registry.get("LEAD")!.purge(tx, organizationId, leadId, actor);

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: leadId, organizationId, deletedAt: { not: null } },
      }),
    );
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: leadId, organizationId, deletedAt: { not: null }, version: 3 },
    });
    expect(purged).toEqual({
      displayName: "Ada Lovelace",
      beforeJson: {
        displayName: "Ada Lovelace",
        deletedAt: deletedAt.toISOString(),
        deletedById: "deleter-1",
        version: 3,
      },
    });
  });
});
