import { randomUUID } from "node:crypto";
import { disconnectPrisma } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signWebhookPayload } from "../modules/web-to-lead/secret-crypto.js";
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

describe("Phase 6: Web-to-Lead Capture & HMAC Webhook", () => {
  let harness: LiveTestHarness;

  beforeAll(async () => {
    harness = await createLiveTestHarness({
      envOverrides: {
        RATE_LIMIT_PUBLIC_LEAD_MAX: "8",
        RATE_LIMIT_PUBLIC_LEAD_WINDOW_MS: "60000",
      },
    });
  }, 60_000);

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
    await disconnectPrisma();
  });

  it("encrypts webhook secrets with AES-256-GCM, rotates secrets, routes leads, handles duplicates & honeypots", async () => {
    const org = await registerOrganization(harness, "WebLeadOrg");
    const repEmail = `weblead-rep-${randomUUID().slice(0, 8)}@example.com`;
    const rep = await harness.prisma.user.create({
      data: {
        organizationId: org.id,
        email: repEmail,
        normalizedEmail: repEmail.toLowerCase(),
        fullName: "Routing Rep",
        role: "REP",
        status: "ACTIVE",
        isRoutingEligible: true,
        isAvailableForRouting: true,
      },
    });

    await harness.prisma.routingRule.create({
      data: {
        organizationId: org.id,
        name: "Website Round Robin",
        isActive: true,
        priority: 1,
        strategy: "ROUND_ROBIN",
        matchConditionsJson: { sources: ["WEBSITE"] },
        eligibleUserIdsJson: [rep.id],
      },
    });

    const createRes = await graphqlRequest<{
      createWebLeadForm: {
        form: { id: string; publicKey: string; webhookSecretPreview: string };
        webhookSecretOnce: string;
      };
    }>(
      harness,
      org.token,
      `mutation CreateForm($input: CreateWebLeadFormInput!) {
        createWebLeadForm(input: $input) {
          form { id publicKey webhookSecretPreview }
          webhookSecretOnce
        }
      }`,
      {
        input: {
          name: "Homepage Contact Form",
          allowedOriginsJson: ["https://customer.example.com"],
          defaultSource: "WEBSITE",
          autoAssign: true,
          duplicatePolicy: "ATTACH_NOTE_AND_NOTIFY",
          honeypotFieldName: "website_url",
          fieldsSchemaJson: [
            { key: "name", label: "Full Name", type: "text", required: true, enabled: true },
            { key: "email", label: "Email", type: "email", required: true, enabled: true },
            { key: "phone", label: "Phone", type: "phone", required: false, enabled: true },
            { key: "message", label: "Message", type: "textarea", required: false, enabled: true },
          ],
        },
      },
    );
    expect(createRes.errors, JSON.stringify(createRes.errors)).toBeUndefined();
    const { form, webhookSecretOnce } = createRes.data!.createWebLeadForm;
    expect(webhookSecretOnce.startsWith("whsec_")).toBe(true);
    expect(form.webhookSecretPreview).not.toBe(webhookSecretOnce);

    // Plaintext secret is NEVER stored in DB
    const dbForm = await harness.prisma.webLeadForm.findUniqueOrThrow({ where: { id: form.id } });
    expect(dbForm.webhookSecretEncrypted).not.toContain(webhookSecretOnce);

    // Public schema endpoint respects allowed origin & leaks zero secrets
    const schemaRes = await request(harness.runtime.app)
      .get(`/api/v1/public/web-to-lead/${form.publicKey}/schema`)
      .set("Origin", "https://customer.example.com");
    expect(schemaRes.status).toBe(200);
    expect(schemaRes.headers["access-control-allow-origin"]).toBe("https://customer.example.com");
    expect(schemaRes.headers["access-control-allow-credentials"]).toBeUndefined();
    expect(schemaRes.body).not.toHaveProperty("organizationId");
    expect(schemaRes.body).not.toHaveProperty("webhookSecretPreview");

    // Unauthorized origin blocked
    const blockedOrigin = await request(harness.runtime.app)
      .get(`/api/v1/public/web-to-lead/${form.publicKey}/schema`)
      .set("Origin", "https://evil.example.net");
    expect(blockedOrigin.status).toBe(403);

    // Honeypot drops silently with zero DB inserts
    const honeyRes = await request(harness.runtime.app)
      .post(`/api/v1/public/web-to-lead/${form.publicKey}`)
      .send({
        name: "Spam Bot",
        email: "bot@spam.example.com",
        website_url: "http://spam.example.com",
      });
    expect(honeyRes.status).toBe(201);
    expect(honeyRes.body.leadId).toBeNull();
    expect(
      await harness.prisma.lead.count({
        where: { organizationId: org.id, normalizedEmail: "bot@spam.example.com" },
      }),
    ).toBe(0);

    // Valid public POST creates lead, strips HTML, routes to rep, creates notification
    const validRes = await request(harness.runtime.app)
      .post(`/api/v1/public/web-to-lead/${form.publicKey}`)
      .set("Origin", "https://customer.example.com")
      .send({
        name: "<b>Jane Prospect</b>",
        email: "jane@prospect.example.com",
        message: "<script>alert(1)</script>Interested in ERP",
      });
    expect(validRes.status).toBe(201);
    expect(validRes.body.accepted).toBe(true);
    expect(validRes.body.deduplicated).toBe(false);

    const lead = await harness.prisma.lead.findUniqueOrThrow({
      where: { id: validRes.body.leadId },
    });
    expect(lead.fullName).toBe("Jane Prospect");
    expect(lead.notes).toBe("Interested in ERP");
    expect(lead.ownerId).toBe(rep.id);
    expect(lead.source).toBe("WEBSITE");

    const notif = await harness.prisma.notification.findFirst({
      where: { organizationId: org.id, recipientId: rep.id, entityId: lead.id },
    });
    expect(notif).not.toBeNull();

    // Duplicate submission attaches NOTE & notifies owner instead of creating new lead
    const dupRes = await request(harness.runtime.app)
      .post(`/api/v1/public/web-to-lead/${form.publicKey}`)
      .send({
        name: "Jane Prospect",
        email: "JANE@prospect.example.com",
        message: "Second follow-up inquiry",
      });
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.deduplicated).toBe(true);
    expect(dupRes.body.leadId).toBe(lead.id);
    expect(await harness.prisma.lead.count({ where: { organizationId: org.id } })).toBe(1);

    // Rotate secret -> old secret rejected on HMAC webhook, new secret succeeds
    const rotateRes = await graphqlRequest<{
      rotateWebLeadFormSecret: { webhookSecretOnce: string };
    }>(
      harness,
      org.token,
      `mutation Rotate($id: UUID!) {
        rotateWebLeadFormSecret(id: $id) { webhookSecretOnce }
      }`,
      { id: form.id },
    );
    const rotatedSecret = rotateRes.data!.rotateWebLeadFormSecret.webhookSecretOnce;
    expect(rotatedSecret).not.toBe(webhookSecretOnce);

    const bodyStr = JSON.stringify({
      name: "Webhook Buyer",
      email: "webhook@buyer.example.com",
      message: "Signed submission",
    });
    const nowTs = Math.floor(Date.now() / 1000);

    // Invalid signature -> 401
    const badSig = await request(harness.runtime.app)
      .post(`/api/v1/webhooks/leads/${form.publicKey}`)
      .set("Content-Type", "application/json")
      .set("X-BizPilot-Timestamp", String(nowTs))
      .set("X-BizPilot-Signature", signWebhookPayload(bodyStr, nowTs, webhookSecretOnce))
      .send(bodyStr);
    expect(badSig.status).toBe(401);

    // Expired timestamp (>300s) -> 401
    const oldTs = nowTs - 600;
    const expiredSig = await request(harness.runtime.app)
      .post(`/api/v1/webhooks/leads/${form.publicKey}`)
      .set("Content-Type", "application/json")
      .set("X-BizPilot-Timestamp", String(oldTs))
      .set("X-BizPilot-Signature", signWebhookPayload(bodyStr, oldTs, rotatedSecret))
      .send(bodyStr);
    expect(expiredSig.status).toBe(401);

    // Valid HMAC -> 201
    const goodSig = await request(harness.runtime.app)
      .post(`/api/v1/webhooks/leads/${form.publicKey}`)
      .set("Content-Type", "application/json")
      .set("X-BizPilot-Timestamp", String(nowTs))
      .set("X-BizPilot-Signature", signWebhookPayload(bodyStr, nowTs, rotatedSecret))
      .send(bodyStr);
    expect(goodSig.status).toBe(201);
    expect(goodSig.body.accepted).toBe(true);
  });

  it("returns 429 when public lead endpoint burst exceeds RATE_LIMIT_PUBLIC_LEAD_MAX", async () => {
    const burstHarness = await createLiveTestHarness({
      envOverrides: {
        RATE_LIMIT_PUBLIC_LEAD_MAX: "3",
        RATE_LIMIT_PUBLIC_LEAD_WINDOW_MS: "60000",
      },
    });
    try {
      const org = await registerOrganization(burstHarness, "RateLimitOrg");
      const createRes = await graphqlRequest<{
        createWebLeadForm: { form: { publicKey: string } };
      }>(
        burstHarness,
        org.token,
        `mutation CreateForm($input: CreateWebLeadFormInput!) {
          createWebLeadForm(input: $input) { form { publicKey } }
        }`,
        {
          input: {
            name: "Burst Form",
            fieldsSchemaJson: [
              { key: "email", label: "Email", type: "email", required: true, enabled: true },
            ],
          },
        },
      );
      const key = createRes.data!.createWebLeadForm.form.publicKey;

      const statuses: number[] = [];
      for (let i = 0; i < 5; i += 1) {
        const res = await request(burstHarness.runtime.app).get(
          `/api/v1/public/web-to-lead/${key}/schema`,
        );
        statuses.push(res.status);
      }
      expect(statuses.slice(0, 3).every((s) => s === 200)).toBe(true);
      expect(statuses.slice(3).includes(429)).toBe(true);
    } finally {
      await burstHarness.close();
    }
  });
});
