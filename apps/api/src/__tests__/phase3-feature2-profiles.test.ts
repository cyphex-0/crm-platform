import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { disconnectPrisma } from "@bizpilot/database";
import { ErrorCode, NotFoundError } from "@bizpilot/shared";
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

describe("Phase 3 Feature 2: 360 Profiles, DataLoaders, Timeline Propagation & Soft-Delete Guard", () => {
  let harness: LiveTestHarness;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  }, 60_000);

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
    await disconnectPrisma();
  });

  it("resolves company360 with 25 contacts, 20 deals, 50 activities, and 10 attachments in <= 12 SQL queries", async () => {
    const org = await registerOrganization(harness, "NPlusOneOrg");
    const openStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isClosed: false },
      orderBy: { order: "asc" },
    });

    const company = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Acme 360 Corp",
        normalizedName: "acme 360 corp",
        domain: "acme360.example.com",
        ownerId: org.userId,
      },
    });

    const contacts = await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        harness.prisma.contact.create({
          data: {
            organizationId: org.id,
            companyId: company.id,
            firstName: `First${i}`,
            lastName: `Last${i}`,
            fullName: `First${i} Last${i}`,
            email: `contact-${i}-${randomUUID().slice(0, 6)}@acme360.example.com`,
            ownerId: org.userId,
          },
        }),
      ),
    );

    const deals = await Promise.all(
      Array.from({ length: 20 }, (_, i) =>
        harness.prisma.deal.create({
          data: {
            organizationId: org.id,
            companyId: company.id,
            contactId: contacts[i % contacts.length]!.id,
            stageId: openStage.id,
            title: `Enterprise Deal ${i}`,
            value: "1500.00",
            amount: "1500.00",
            baseAmount: "1500.00",
            exchangeRateToBase: "1.000000",
            currency: "USD",
            status: "OPEN",
            ownerId: org.userId,
          },
        }),
      ),
    );

    await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        harness.prisma.activity.create({
          data: {
            organizationId: org.id,
            type: i % 2 === 0 ? "CALL" : "NOTE",
            subject: `Timeline Activity ${i}`,
            body: `Activity body ${i}`,
            actorId: org.userId,
            authorId: org.userId,
            companyId: company.id,
            contactId: contacts[i % contacts.length]!.id,
            dealId: deals[i % deals.length]!.id,
            occurredAt: new Date(Date.now() - i * 60_000),
            dueAt: i < 3 ? new Date(Date.now() + 86_400_000) : null,
            completedAt: null,
          },
        }),
      ),
    );

    await Promise.all(
      Array.from({ length: 3 }, (_, i) =>
        harness.prisma.task.create({
          data: {
            organizationId: org.id,
            title: `Open follow-up task ${i}`,
            type: "FOLLOW_UP",
            priority: "MEDIUM",
            status: i === 2 ? "IN_PROGRESS" : "PENDING",
            dueAt: new Date(Date.now() + 86_400_000),
            assigneeId: org.userId,
            createdById: org.userId,
            companyId: company.id,
            contactId: contacts[i % contacts.length]!.id,
            dealId: deals[i % deals.length]!.id,
          },
        }),
      ),
    );

    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        harness.prisma.attachment.create({
          data: {
            organizationId: org.id,
            uploadedById: org.userId,
            companyId: company.id,
            storageKey: `org/${org.id}/attachments/${randomUUID()}-${i}.pdf`,
            originalFilename: `proposal-${i}.pdf`,
            mimeType: "application/pdf",
            sizeBytes: 1024 + i,
          },
        }),
      ),
    );

    let queryCount = 0;
    const executedQueries: string[] = [];
    let counting = false;
    harness.prisma.$on("query", (event) => {
      if (counting) {
        queryCount += 1;
        executedQueries.push(event.query);
      }
    });

    const query = `
      query Company360($id: UUID!) {
        company360(id: $id) {
          company {
            id
            name
            owner { id fullName }
          }
          contacts {
            id
            firstName
            lastName
            owner { id fullName }
          }
          deals {
            id
            title
            stage { id name }
            owner { id fullName }
          }
          attachments {
            id
            originalFilename
            uploadedBy { id fullName }
          }
          openTasksCount
          timeline {
            totalCount
            pageInfo { hasNextPage endCursor }
            items {
              id
              subject
              actor { id fullName }
            }
          }
        }
      }
    `;

    counting = true;
    const result = await graphqlRequest<{
      company360: {
        company: { id: string; name: string };
        contacts: Array<{ id: string }>;
        deals: Array<{ id: string }>;
        attachments: Array<{ id: string }>;
        openTasksCount: number;
        timeline: {
          totalCount: number;
          pageInfo: { hasNextPage: boolean; endCursor: string | null };
          items: Array<{ id: string }>;
        };
      };
    }>(harness, org.token, query, { id: company.id });
    counting = false;

    expect(result.errors).toBeUndefined();
    const profile = result.data?.company360;
    expect(profile).toBeDefined();
    expect(profile?.company.id).toBe(company.id);
    expect(profile?.contacts).toHaveLength(25);
    expect(profile?.deals).toHaveLength(20);
    expect(profile?.attachments).toHaveLength(10);
    expect(profile?.openTasksCount).toBe(3);
    expect(profile?.timeline.totalCount).toBe(50);
    expect(profile?.timeline.items).toHaveLength(25);
    expect(profile?.timeline.pageInfo.hasNextPage).toBe(true);
    expect(profile?.timeline.pageInfo.endCursor).toBeTruthy();

    expect(queryCount).toBeLessThanOrEqual(12);
    expect(
      executedQueries.some((sql) => sql.includes("ROW_NUMBER()") && sql.includes("sub.rn <=")),
    ).toBe(true);
  }, 30_000);

  it("propagates Deal activities to Company/Contact timelines, clears isAtRisk, supports cursor pagination & note edits", async () => {
    const org = await registerOrganization(harness, "TimelineOrg");
    const openStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isClosed: false },
      orderBy: { order: "asc" },
    });

    const company = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Timeline Co",
        normalizedName: "timeline co",
        ownerId: org.userId,
      },
    });
    const contact = await harness.prisma.contact.create({
      data: {
        organizationId: org.id,
        companyId: company.id,
        firstName: "Tariq",
        lastName: "Hasan",
        fullName: "Tariq Hasan",
        ownerId: org.userId,
      },
    });
    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        companyId: company.id,
        contactId: contact.id,
        stageId: openStage.id,
        title: "Timeline Deal",
        value: "5000.00",
        currency: "USD",
        status: "OPEN",
        isAtRisk: true,
        atRiskReason: "No activity for 7 days",
        atRiskSince: new Date(),
        ownerId: org.userId,
      },
    });

    const logMutation = `
      mutation LogActivity($input: LogActivityInput!) {
        logActivity(input: $input) {
          id
          subject
          outcome
          companyId
          contactId
          dealId
        }
      }
    `;

    for (let i = 0; i < 3; i++) {
      const res = await graphqlRequest<{
        logActivity: {
          id: string;
          companyId: string | null;
          contactId: string | null;
          dealId: string | null;
        };
      }>(harness, org.token, logMutation, {
        input: {
          type: "CALL",
          subject: `Follow-up call ${i}`,
          outcome: "Answered",
          body: `Discussed pricing ${i}`,
          dealId: deal.id,
        },
      });
      expect(res.errors).toBeUndefined();
      expect(res.data?.logActivity.companyId).toBe(company.id);
      expect(res.data?.logActivity.contactId).toBe(contact.id);
      expect(res.data?.logActivity.dealId).toBe(deal.id);
    }

    // Verify lastActivityAt propagated and Deal.isAtRisk cleared
    const [updatedDeal, updatedCompany, updatedContact] = await Promise.all([
      harness.prisma.deal.findUniqueOrThrow({ where: { id: deal.id } }),
      harness.prisma.company.findUniqueOrThrow({ where: { id: company.id } }),
      harness.prisma.contact.findUniqueOrThrow({ where: { id: contact.id } }),
    ]);
    expect(updatedDeal.isAtRisk).toBe(false);
    expect(updatedDeal.lastActivityAt).not.toBeNull();
    expect(updatedCompany.lastActivityAt).not.toBeNull();
    expect(updatedContact.lastActivityAt).not.toBeNull();

    // Verify contact360 resolves linked entities and timeline
    const contact360Res = await graphqlRequest<{
      contact360: {
        contact: { id: string };
        company: { id: string } | null;
        deals: Array<{ id: string }>;
        timeline: { totalCount: number; items: Array<{ id: string }> };
      };
    }>(
      harness,
      org.token,
      `
      query Contact360($id: UUID!) {
        contact360(id: $id) {
          contact { id }
          company { id }
          deals { id }
          timeline {
            totalCount
            items { id }
          }
        }
      }
      `,
      { id: contact.id },
    );
    expect(contact360Res.errors).toBeUndefined();
    expect(contact360Res.data?.contact360.company?.id).toBe(company.id);
    expect(contact360Res.data?.contact360.deals).toHaveLength(1);
    expect(contact360Res.data?.contact360.timeline.totalCount).toBe(3);

    // Verify cursor pagination on activities
    const timelineQuery = `
      query Timeline($entityType: ActivityEntityType!, $entityId: UUID!, $cursor: String, $limit: Int) {
        activities(entityType: $entityType, entityId: $entityId, cursor: $cursor, limit: $limit) {
          totalCount
          pageInfo { hasNextPage endCursor }
          items { id subject }
        }
      }
    `;
    const page1 = await graphqlRequest<{
      activities: {
        totalCount: number;
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        items: Array<{ id: string; subject: string }>;
      };
    }>(harness, org.token, timelineQuery, {
      entityType: "COMPANY",
      entityId: company.id,
      limit: 2,
    });
    expect(page1.errors).toBeUndefined();
    expect(page1.data?.activities.totalCount).toBe(3);
    expect(page1.data?.activities.items).toHaveLength(2);
    expect(page1.data?.activities.pageInfo.hasNextPage).toBe(true);

    const page2 = await graphqlRequest<{
      activities: {
        totalCount: number;
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        items: Array<{ id: string; subject: string }>;
      };
    }>(harness, org.token, timelineQuery, {
      entityType: "COMPANY",
      entityId: company.id,
      cursor: page1.data?.activities.pageInfo.endCursor,
      limit: 2,
    });
    expect(page2.errors).toBeUndefined();
    expect(page2.data?.activities.items).toHaveLength(1);
    expect(page2.data?.activities.pageInfo.hasNextPage).toBe(false);
    const page1Ids = new Set(page1.data?.activities.items.map((i) => i.id));
    expect(page1Ids.has(page2.data!.activities.items[0]!.id)).toBe(false);

    // Update note and soft-delete activity
    const activityId = page2.data!.activities.items[0]!.id;
    const editRes = await graphqlRequest<{
      updateActivityNote: { id: string; body: string; editedAt: string | null };
    }>(
      harness,
      org.token,
      `
      mutation UpdateNote($id: UUID!, $input: UpdateActivityNoteInput!) {
        updateActivityNote(id: $id, input: $input) {
          id
          body
          editedAt
        }
      }
      `,
      { id: activityId, input: { body: "Updated body text" } },
    );
    expect(editRes.errors).toBeUndefined();
    expect(editRes.data?.updateActivityNote.body).toBe("Updated body text");
    expect(editRes.data?.updateActivityNote.editedAt).not.toBeNull();

    const delRes = await graphqlRequest<{ softDeleteActivity: { id: string } }>(
      harness,
      org.token,
      `
      mutation SoftDeleteActivity($id: UUID!) {
        softDeleteActivity(id: $id) { id deletedAt }
      }
      `,
      { id: activityId },
    );
    expect(delRes.errors).toBeUndefined();
    expect(delRes.data?.softDeleteActivity.id).toBe(activityId);
  });

  it("blocks softDeleteCompany with CONFLICT when open deals exist, and enforces repVisibilityScope", async () => {
    const org = await registerOrganization(harness, "GuardOrg");
    const openStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isClosed: false },
      orderBy: { order: "asc" },
    });
    const wonStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isClosed: true, isWon: true },
    });

    const company = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Guarded Co",
        normalizedName: "guarded co",
        ownerId: org.userId,
      },
    });
    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        companyId: company.id,
        stageId: openStage.id,
        title: "Open Blocking Deal",
        value: "1000.00",
        currency: "USD",
        status: "OPEN",
        ownerId: org.userId,
      },
    });

    const deleteCompanyMutation = `
      mutation SoftDeleteCompany($id: UUID!, $version: Int!) {
        softDeleteCompany(id: $id, version: $version) {
          id
          deletedAt
        }
      }
    `;

    const blocked = await graphqlRequest(harness, org.token, deleteCompanyMutation, {
      id: company.id,
      version: company.version,
    });
    expect(blocked.errors).toBeDefined();
    expect(blocked.errors?.[0]?.extensions?.code).toBe(ErrorCode.CONFLICT);

    // Close the deal, then softDeleteCompany should succeed
    await harness.prisma.deal.update({
      where: { id: deal.id },
      data: { status: "WON", stageId: wonStage.id, closedAt: new Date() },
    });

    const allowed = await graphqlRequest<{ softDeleteCompany: { id: string; deletedAt: string } }>(
      harness,
      org.token,
      deleteCompanyMutation,
      { id: company.id, version: company.version },
    );
    expect(allowed.errors).toBeUndefined();
    expect(allowed.data?.softDeleteCompany.id).toBe(company.id);

    // Verify repVisibilityScope = OWN_ASSIGNED blocks REP from seeing Admin-owned company360
    await harness.prisma.organizationSettings.update({
      where: { organizationId: org.id },
      data: { repVisibilityScope: "OWN_ASSIGNED" },
    });
    const repEmail = `rep-${randomUUID().slice(0, 8)}@example.com`;
    const repUser = await harness.prisma.user.create({
      data: {
        organizationId: org.id,
        email: repEmail,
        normalizedEmail: repEmail,
        passwordHash: await argon2.hash("Password123!"),
        fullName: "Sales Rep",
        role: "REP",
        status: "ACTIVE",
      },
    });
    const repLoginRes = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email: repEmail, password: "Password123!" });
    expect(repLoginRes.status).toBe(200);
    const repToken = repLoginRes.body.accessToken as string;

    const adminCompany = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Admin Only Co",
        normalizedName: "admin only co",
        ownerId: org.userId,
      },
    });
    const repCompany = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Rep Own Co",
        normalizedName: "rep own co",
        ownerId: repUser.id,
      },
    });

    const company360Query = `
      query Company360($id: UUID!) {
        company360(id: $id) {
          company { id name }
        }
      }
    `;

    const hiddenRes = await graphqlRequest<{ company360: unknown }>(
      harness,
      repToken,
      company360Query,
      { id: adminCompany.id },
    );
    expect(hiddenRes.errors).toBeUndefined();
    expect(hiddenRes.data?.company360).toBeNull();

    const visibleRes = await graphqlRequest<{ company360: { company: { id: string } } | null }>(
      harness,
      repToken,
      company360Query,
      { id: repCompany.id },
    );
    expect(visibleRes.errors).toBeUndefined();
    expect(visibleRes.data?.company360?.company.id).toBe(repCompany.id);
  });

  it("blocks OWN_ASSIGNED REP from seeing another rep's nested 360 entities or logging/reading/editing their activities", async () => {
    const org = await registerOrganization(harness, "StrictVisibilityOrg");
    await harness.prisma.organizationSettings.update({
      where: { organizationId: org.id },
      data: { repVisibilityScope: "OWN_ASSIGNED" },
    });
    const openStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isClosed: false },
      orderBy: { order: "asc" },
    });

    const createRep = async (label: string) => {
      const email = `${label}-${randomUUID().slice(0, 8)}@example.com`;
      const user = await harness.prisma.user.create({
        data: {
          organizationId: org.id,
          email,
          normalizedEmail: email,
          passwordHash: await argon2.hash("Password123!"),
          fullName: `Rep ${label}`,
          role: "REP",
          status: "ACTIVE",
        },
      });
      const loginRes = await request(harness.runtime.app)
        .post("/api/v1/auth/login")
        .send({ email, password: "Password123!" });
      expect(loginRes.status).toBe(200);
      return { user, token: loginRes.body.accessToken as string };
    };

    const repA = await createRep("repa");
    const repB = await createRep("repb");

    const repACompany = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "RepA Company",
        normalizedName: "repa company",
        ownerId: repA.user.id,
      },
    });
    const adminCompany = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Admin Company",
        normalizedName: "admin company",
        ownerId: org.userId,
      },
    });

    const repAContact = await harness.prisma.contact.create({
      data: {
        organizationId: org.id,
        companyId: repACompany.id,
        firstName: "RepA",
        lastName: "Contact",
        fullName: "RepA Contact",
        ownerId: repA.user.id,
      },
    });
    const repBContact = await harness.prisma.contact.create({
      data: {
        organizationId: org.id,
        companyId: repACompany.id,
        firstName: "RepB",
        lastName: "Contact",
        fullName: "RepB Contact",
        ownerId: repB.user.id,
      },
    });

    const repADeal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        companyId: repACompany.id,
        contactId: repAContact.id,
        stageId: openStage.id,
        title: "RepA Deal",
        value: "1000.00",
        currency: "USD",
        status: "OPEN",
        ownerId: repA.user.id,
      },
    });
    const repBDeal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        companyId: repACompany.id,
        contactId: repAContact.id,
        stageId: openStage.id,
        title: "RepB Secret Deal",
        value: "9999.00",
        currency: "USD",
        status: "OPEN",
        isAtRisk: true,
        atRiskReason: "Stale",
        ownerId: repB.user.id,
      },
    });

    const repBActivity = await harness.prisma.activity.create({
      data: {
        organizationId: org.id,
        type: "NOTE",
        subject: "RepB Secret Note",
        body: "Confidential",
        actorId: repB.user.id,
        authorId: repB.user.id,
        companyId: repACompany.id,
        contactId: repAContact.id,
        dealId: repBDeal.id,
      },
    });

    // 1. company360(repACompany.id) for RepA must NOT leak RepB's contact, deal, or activity
    const c360Res = await graphqlRequest<{
      company360: {
        contacts: Array<{ id: string }>;
        deals: Array<{ id: string }>;
        timeline: { items: Array<{ id: string }> };
      } | null;
    }>(
      harness,
      repA.token,
      `
      query Company360($id: UUID!) {
        company360(id: $id) {
          contacts { id }
          deals { id }
          timeline { items { id } }
        }
      }
      `,
      { id: repACompany.id },
    );
    expect(c360Res.errors).toBeUndefined();
    expect(c360Res.data?.company360?.contacts.map((c) => c.id)).toEqual([repAContact.id]);
    expect(c360Res.data?.company360?.deals.map((d) => d.id)).toEqual([repADeal.id]);
    expect(c360Res.data?.company360?.timeline.items.map((a) => a.id)).toEqual([]);

    // 2. contact360(repAContact.id) for RepA must NOT leak RepB's deal, and Contact360.company hides Admin's company
    const repAContactOnAdminCo = await harness.prisma.contact.create({
      data: {
        organizationId: org.id,
        companyId: adminCompany.id,
        firstName: "RepA",
        lastName: "OnAdminCo",
        fullName: "RepA OnAdminCo",
        ownerId: repA.user.id,
      },
    });
    const ct360Res = await graphqlRequest<{
      contact360: {
        deals: Array<{ id: string }>;
      } | null;
    }>(
      harness,
      repA.token,
      `
      query Contact360($id: UUID!) {
        contact360(id: $id) {
          deals { id }
        }
      }
      `,
      { id: repAContact.id },
    );
    expect(ct360Res.errors).toBeUndefined();
    expect(ct360Res.data?.contact360?.deals.map((d) => d.id)).toEqual([repADeal.id]);

    const ct360HiddenCoRes = await graphqlRequest<{
      contact360: { company: { id: string } | null } | null;
    }>(
      harness,
      repA.token,
      `
      query Contact360Co($id: UUID!) {
        contact360(id: $id) {
          company { id }
        }
      }
      `,
      { id: repAContactOnAdminCo.id },
    );
    expect(ct360HiddenCoRes.errors).toBeUndefined();
    expect(ct360HiddenCoRes.data?.contact360?.company).toBeNull();

    // 3. RepA cannot logActivity on RepB's deal, and RepB's Deal.isAtRisk stays true
    const logOnRepBDeal = await graphqlRequest(
      harness,
      repA.token,
      `mutation($input: LogActivityInput!) { logActivity(input: $input) { id } }`,
      { input: { type: "CALL", subject: "Unauthorized call", dealId: repBDeal.id } },
    );
    expect(logOnRepBDeal.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);
    const dealStillAtRisk = await harness.prisma.deal.findUniqueOrThrow({
      where: { id: repBDeal.id },
    });
    expect(dealStillAtRisk.isAtRisk).toBe(true);

    // 4. RepA cannot read, edit, or filter RepB's activity via activity(id), updateActivityNote, or activities(filter:{dealId})
    const readRepBAct = await graphqlRequest(
      harness,
      repA.token,
      `query($id: UUID!) { activity(id: $id) { id } }`,
      { id: repBActivity.id },
    );
    expect(readRepBAct.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    const editRepBAct = await graphqlRequest(
      harness,
      repA.token,
      `mutation($id: UUID!, $input: UpdateActivityNoteInput!) { updateActivityNote(id: $id, input: $input) { id } }`,
      { id: repBActivity.id, input: { body: "Tampered" } },
    );
    expect(editRepBAct.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    const listByDealRes = await graphqlRequest<{
      activities: { totalCount: number; items: Array<{ id: string }> };
    }>(
      harness,
      repA.token,
      `query($filter: ActivityFilterInput) { activities(filter: $filter) { totalCount items { id } } }`,
      { filter: { dealId: repBDeal.id } },
    );
    expect(listByDealRes.errors).toBeUndefined();
    expect(listByDealRes.data?.activities.totalCount).toBe(0);
    expect(listByDealRes.data?.activities.items).toEqual([]);

    // 5. RepA cannot updateCompany or linkContactToCompany on Admin's company or RepB's contact
    const updateAdminCo = await graphqlRequest(
      harness,
      repA.token,
      `mutation($id: UUID!, $input: UpdateCompanyInput!) { updateCompany(id: $id, input: $input) { id } }`,
      { id: adminCompany.id, input: { version: adminCompany.version, name: "Hijacked" } },
    );
    expect(updateAdminCo.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    const linkRepBContact = await graphqlRequest(
      harness,
      repA.token,
      `mutation($companyId: UUID!, $contactId: UUID!, $version: Int!) { linkContactToCompany(companyId: $companyId, contactId: $contactId, version: $version) }`,
      { companyId: repACompany.id, contactId: repBContact.id, version: repBContact.version },
    );
    expect(linkRepBContact.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    // 6. Negative: softDeleteActivity, markComplete, softDeleteCompany, linkDealToCompany, and Company.{contacts,deals}
    const delRepBAct = await graphqlRequest(
      harness,
      repA.token,
      `mutation($id: UUID!) { softDeleteActivity(id: $id) { id } }`,
      { id: repBActivity.id },
    );
    expect(delRepBAct.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    const repAActor = {
      userId: repA.user.id,
      organizationId: org.id,
      role: "REP" as const,
      email: repA.user.email,
    };
    await expect(
      harness.runtime.services.activityService.markComplete(repAActor, repBActivity.id),
    ).rejects.toBeInstanceOf(NotFoundError);

    const delAdminCo = await graphqlRequest(
      harness,
      repA.token,
      `mutation($id: UUID!, $version: Int!) { softDeleteCompany(id: $id, version: $version) { id } }`,
      { id: adminCompany.id, version: adminCompany.version },
    );
    expect(delAdminCo.errors?.[0]?.extensions?.code).toBe(ErrorCode.FORBIDDEN);

    await expect(
      harness.runtime.services.companyService.listContacts(repAActor, adminCompany.id),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      harness.runtime.services.companyService.listDeals(repAActor, adminCompany.id),
    ).rejects.toBeInstanceOf(NotFoundError);

    const linkRepBDeal = await graphqlRequest(
      harness,
      repA.token,
      `mutation($companyId: UUID!, $dealId: UUID!, $version: Int!) { linkDealToCompany(companyId: $companyId, dealId: $dealId, version: $version) }`,
      { companyId: repACompany.id, dealId: repBDeal.id, version: repBDeal.version },
    );
    expect(linkRepBDeal.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    const companyNestedRes = await graphqlRequest<{
      company: {
        contacts: Array<{ id: string }>;
        deals: Array<{ id: string }>;
      } | null;
    }>(
      harness,
      repA.token,
      `
      query CompanyNested($id: UUID!) {
        company(id: $id) {
          contacts { id }
          deals { id }
        }
      }
      `,
      { id: repACompany.id },
    );
    expect(companyNestedRes.errors).toBeUndefined();
    expect(companyNestedRes.data?.company?.contacts.map((c) => c.id)).toEqual([repAContact.id]);
    expect(companyNestedRes.data?.company?.deals.map((d) => d.id)).toEqual([repADeal.id]);
  });

  it("does not move lastActivityAt backwards when logging a backdated activity, while clearing Deal.isAtRisk", async () => {
    const org = await registerOrganization(harness, "BackdateOrg");
    const openStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isClosed: false },
      orderBy: { order: "asc" },
    });

    const newerDate = new Date("2026-12-20T12:00:00.000Z");
    const olderDate = new Date("2026-12-10T12:00:00.000Z");

    const company = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Backdate Co",
        normalizedName: "backdate co",
        ownerId: org.userId,
      },
    });
    const contact = await harness.prisma.contact.create({
      data: {
        organizationId: org.id,
        companyId: company.id,
        firstName: "Back",
        lastName: "Date",
        fullName: "Back Date",
        ownerId: org.userId,
      },
    });
    const deal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        companyId: company.id,
        contactId: contact.id,
        stageId: openStage.id,
        title: "Backdate Deal",
        value: "2000.00",
        currency: "USD",
        status: "OPEN",
        ownerId: org.userId,
      },
    });

    const logMutation = `
      mutation LogActivity($input: LogActivityInput!) {
        logActivity(input: $input) { id occurredAt }
      }
    `;

    // 1. Log newer activity
    const newerRes = await graphqlRequest(harness, org.token, logMutation, {
      input: {
        type: "CALL",
        subject: "Recent call",
        occurredAt: newerDate.toISOString(),
        dealId: deal.id,
      },
    });
    expect(newerRes.errors).toBeUndefined();

    // Mark deal as at-risk, then log a backdated activity
    await harness.prisma.deal.update({
      where: { id: deal.id },
      data: { isAtRisk: true, atRiskReason: "Stale check" },
    });

    const olderRes = await graphqlRequest(harness, org.token, logMutation, {
      input: {
        type: "NOTE",
        subject: "Backdated note",
        occurredAt: olderDate.toISOString(),
        dealId: deal.id,
      },
    });
    expect(olderRes.errors).toBeUndefined();

    const [afterDeal, afterCompany, afterContact] = await Promise.all([
      harness.prisma.deal.findUniqueOrThrow({ where: { id: deal.id } }),
      harness.prisma.company.findUniqueOrThrow({ where: { id: company.id } }),
      harness.prisma.contact.findUniqueOrThrow({ where: { id: contact.id } }),
    ]);

    expect(afterDeal.lastActivityAt?.toISOString()).toBe(newerDate.toISOString());
    expect(afterCompany.lastActivityAt?.toISOString()).toBe(newerDate.toISOString());
    expect(afterContact.lastActivityAt?.toISOString()).toBe(newerDate.toISOString());
    expect(afterDeal.isAtRisk).toBe(false);
  });

  it("excludes cross-rep Deal activities on Contact360/Company360 timelines with accurate totalCount and blocks reassigned Deal activities", async () => {
    const org = await registerOrganization(harness, "TimelineVisOrg");
    await harness.prisma.organizationSettings.update({
      where: { organizationId: org.id },
      data: { repVisibilityScope: "OWN_ASSIGNED" },
    });
    const openStage = await harness.prisma.pipelineStage.findFirstOrThrow({
      where: { organizationId: org.id, isClosed: false },
      orderBy: { order: "asc" },
    });

    const repEmail = `rep-tlvis-${randomUUID().slice(0, 8)}@example.com`;
    const repUser = await harness.prisma.user.create({
      data: {
        organizationId: org.id,
        email: repEmail,
        normalizedEmail: repEmail,
        passwordHash: await argon2.hash("Password123!"),
        fullName: "Rep TimelineVis",
        role: "REP",
        status: "ACTIVE",
      },
    });
    const repLoginRes = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email: repEmail, password: "Password123!" });
    expect(repLoginRes.status).toBe(200);
    const repToken = repLoginRes.body.accessToken as string;

    const repCompany = await harness.prisma.company.create({
      data: {
        organizationId: org.id,
        name: "Rep Owned Co",
        normalizedName: "rep owned co",
        ownerId: repUser.id,
      },
    });
    const repContact = await harness.prisma.contact.create({
      data: {
        organizationId: org.id,
        companyId: repCompany.id,
        firstName: "Rep",
        lastName: "Contact",
        fullName: "Rep Contact",
        ownerId: repUser.id,
      },
    });
    const adminDeal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        companyId: repCompany.id,
        contactId: repContact.id,
        stageId: openStage.id,
        title: "Admin Deal On Rep Contact",
        value: "7500.00",
        currency: "USD",
        status: "OPEN",
        ownerId: org.userId,
      },
    });

    // ADMIN logs an activity on ADMIN's Deal linked to REP's Contact and Company
    const adminLogRes = await graphqlRequest<{ logActivity: { id: string } }>(
      harness,
      org.token,
      `
      mutation LogAdminDealAct($input: LogActivityInput!) {
        logActivity(input: $input) { id }
      }
      `,
      {
        input: {
          type: "CALL",
          subject: "Confidential Admin Deal Call",
          dealId: adminDeal.id,
        },
      },
    );
    expect(adminLogRes.errors).toBeUndefined();
    const adminDealActivityId = adminLogRes.data!.logActivity.id;

    // Seed 26 visible REP activities on repCompany (26 > 25 page size to test accurate totalCount)
    const nowMs = Date.now();
    await harness.prisma.activity.createMany({
      data: Array.from({ length: 26 }, (_, i) => ({
        organizationId: org.id,
        type: "NOTE" as const,
        subject: `Rep Company Note ${i}`,
        actorId: repUser.id,
        authorId: repUser.id,
        companyId: repCompany.id,
        occurredAt: new Date(nowMs - (i + 1) * 60_000),
      })),
    });

    // REP contact360 timeline must exclude ADMIN's Deal activity
    const contact360Res = await graphqlRequest<{
      contact360: {
        timeline: { totalCount: number; items: Array<{ id: string }> };
      } | null;
    }>(
      harness,
      repToken,
      `
      query Contact360Vis($id: UUID!) {
        contact360(id: $id) {
          timeline { totalCount items { id } }
        }
      }
      `,
      { id: repContact.id },
    );
    expect(contact360Res.errors).toBeUndefined();
    expect(contact360Res.data?.contact360?.timeline.totalCount).toBe(0);
    expect(
      contact360Res.data?.contact360?.timeline.items.some((a) => a.id === adminDealActivityId),
    ).toBe(false);

    // REP company360 timeline must exclude ADMIN's Deal activity and report exact visible totalCount=26
    const company360Res = await graphqlRequest<{
      company360: {
        timeline: {
          totalCount: number;
          pageInfo: { hasNextPage: boolean; endCursor: string | null };
          items: Array<{ id: string }>;
        };
      } | null;
    }>(
      harness,
      repToken,
      `
      query Company360Vis($id: UUID!) {
        company360(id: $id) {
          timeline {
            totalCount
            pageInfo { hasNextPage endCursor }
            items { id }
          }
        }
      }
      `,
      { id: repCompany.id },
    );
    expect(company360Res.errors).toBeUndefined();
    expect(company360Res.data?.company360?.timeline.items).toHaveLength(25);
    expect(company360Res.data?.company360?.timeline.totalCount).toBe(26);
    expect(company360Res.data?.company360?.timeline.pageInfo.hasNextPage).toBe(true);
    expect(
      company360Res.data?.company360?.timeline.items.some((a) => a.id === adminDealActivityId),
    ).toBe(false);

    // Reassigned Deal: REP logs activity on own Deal, then Deal is reassigned to ADMIN -> REP gets NOT_FOUND
    const repDeal = await harness.prisma.deal.create({
      data: {
        organizationId: org.id,
        companyId: repCompany.id,
        contactId: repContact.id,
        stageId: openStage.id,
        title: "Deal To Reassign",
        value: "3000.00",
        currency: "USD",
        status: "OPEN",
        ownerId: repUser.id,
      },
    });
    const repActRes = await graphqlRequest<{ logActivity: { id: string } }>(
      harness,
      repToken,
      `
      mutation LogRepDealAct($input: LogActivityInput!) {
        logActivity(input: $input) { id }
      }
      `,
      {
        input: {
          type: "NOTE",
          subject: "Before reassignment note",
          body: "Initial text",
          dealId: repDeal.id,
        },
      },
    );
    expect(repActRes.errors).toBeUndefined();
    const repDealActivityId = repActRes.data!.logActivity.id;

    await harness.prisma.deal.update({
      where: { id: repDeal.id },
      data: { ownerId: org.userId },
    });

    const readAfterReassign = await graphqlRequest(
      harness,
      repToken,
      `query ReadAct($id: UUID!) { activity(id: $id) { id } }`,
      { id: repDealActivityId },
    );
    expect(readAfterReassign.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);

    const editAfterReassign = await graphqlRequest(
      harness,
      repToken,
      `mutation EditAct($id: UUID!, $input: UpdateActivityNoteInput!) { updateActivityNote(id: $id, input: $input) { id } }`,
      { id: repDealActivityId, input: { body: "Should be blocked" } },
    );
    expect(editAfterReassign.errors?.[0]?.extensions?.code).toBe(ErrorCode.NOT_FOUND);
  });
});
