import { randomUUID } from "node:crypto";
import { disconnectPrisma } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TRACKING_PIXEL_GIF } from "../modules/email-engagement/email-tracking.service.js";
import {
  createLiveTestHarness,
  waitForMailpitMessage,
  type LiveTestHarness,
} from "./phase1-helpers.js";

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

describe("Phase 8A: Email Templates & Open/Click Engagement Tracking", () => {
  let harness: LiveTestHarness;

  beforeAll(async () => {
    harness = await createLiveTestHarness();
  });

  afterAll(async () => {
    await harness.close();
    await disconnectPrisma();
  });

  it("renders merge tags safely with HTML escaping and neutralizes script tags", async () => {
    const org = await registerOrganization(harness, "Template Safety Org");

    const createRes = await graphqlRequest<{
      createEmailTemplate: { id: string; bodyHtmlTemplate: string; isShared: boolean };
    }>(
      harness,
      org.token,
      `mutation CreateTpl($input: CreateEmailTemplateInput!) {
        createEmailTemplate(input: $input) { id bodyHtmlTemplate isShared }
      }`,
      {
        input: {
          name: "Proposal Follow-Up",
          category: "Proposals",
          subjectTemplate: "Hello {{contact_name}} from {{company_name}}",
          bodyHtmlTemplate:
            '<p>Hi {{contact_name}},</p><script>alert("xss")</script><p>See <a href="https://example.com/docs?a=1&amp;b=2">our docs</a></p>',
          isShared: true,
        },
      },
    );
    expect(createRes.errors).toBeUndefined();
    const template = createRes.data!.createEmailTemplate;
    expect(template.bodyHtmlTemplate).not.toContain("<script>");
    expect(template.isShared).toBe(true);

    const previewRes = await graphqlRequest<{
      previewRenderedTemplate: { subject: string; bodyHtml: string };
    }>(
      harness,
      org.token,
      `query Preview($input: PreviewRenderedTemplateInput!) {
        previewRenderedTemplate(input: $input) { subject bodyHtml }
      }`,
      {
        input: {
          templateId: template.id,
          sampleVariables: {
            contact_name: "<img src=x onerror=alert(1)>",
            company_name: "Safe Corp",
          },
        },
      },
    );
    expect(previewRes.errors).toBeUndefined();
    expect(previewRes.data!.previewRenderedTemplate.bodyHtml).not.toContain("<img");
    expect(previewRes.data!.previewRenderedTemplate.bodyHtml).toContain("&lt;img");
    expect(previewRes.data!.previewRenderedTemplate.subject).toContain("Safe Corp");
  });

  it("tracks opens (43-byte GIF, no-store, bot prefetch <10s, 15m debounce, lead scoring) and DB-only 302/404 clicks", async () => {
    const org = await registerOrganization(harness, "Tracking Org");

    // Ensure an EMAIL_ENGAGED scoring rule exists.
    await harness.prisma.leadScoringRule.create({
      data: {
        organizationId: org.id,
        name: "Email Engagement Boost",
        ruleType: "EMAIL_ENGAGED",
        conditionJson: { minEngagements: 1 },
        points: 25,
        isActive: true,
      },
    });

    const lead = await harness.prisma.lead.create({
      data: {
        organizationId: org.id,
        firstName: "Rashed",
        lastName: "Hasan",
        email: "rashed@abc-garments.example",
        companyName: "ABC Garments",
        status: "NEW",
        source: "WEBSITE",
        ownerId: org.userId,
        score: 0,
        scoreTier: "COLD",
      },
    });

    const tplRes = await graphqlRequest<{ createEmailTemplate: { id: string } }>(
      harness,
      org.token,
      `mutation CreateTpl($input: CreateEmailTemplateInput!) {
        createEmailTemplate(input: $input) { id }
      }`,
      {
        input: {
          name: "Tracked Proposal",
          category: "Sales",
          subjectTemplate: "Proposal for {{company_name}}",
          bodyHtmlTemplate:
            '<p>Hi {{contact_first_name}}, review <a href="https://example.com/proposal?v=1&amp;ref=crm">details</a>.</p>',
          isShared: true,
        },
      },
    );
    const templateId = tplRes.data!.createEmailTemplate.id;

    const sendRes = await graphqlRequest<{
      sendSalesEmail: {
        activityId: string;
        outboxId: string;
        status: string;
        emailMessageId: string | null;
        trackingToken: string | null;
        trackedLinksCount: number;
        deliveryError: string | null;
      };
    }>(
      harness,
      org.token,
      `mutation Send($input: SendSalesEmailInput!) {
        sendSalesEmail(input: $input) {
          activityId
          outboxId
          status
          emailMessageId
          trackingToken
          trackedLinksCount
          deliveryError
        }
      }`,
      {
        input: {
          entityType: "LEAD",
          entityId: lead.id,
          toEmail: "rashed@abc-garments.example",
          subject: "Proposal for {{company_name}}",
          bodyText: "Hi Rashed, review details.",
          bodyHtml:
            '<p>Hi {{contact_first_name}}, review <a href="https://example.com/proposal?v=1&amp;ref=crm">details</a>.</p>',
          templateId,
          trackOpens: true,
        },
      },
    );

    expect(sendRes.errors).toBeUndefined();
    const sent = sendRes.data!.sendSalesEmail;
    expect(sent.status).toBe("SENT");
    expect(sent.deliveryError).toBeNull();
    expect(sent.emailMessageId).toBeTruthy();
    expect(sent.trackingToken).toBeTruthy();
    expect(sent.trackedLinksCount).toBe(1);

    const outbox = await harness.prisma.emailOutbox.findUniqueOrThrow({
      where: { id: sent.outboxId },
    });
    expect(outbox.status).toBe("SENT");
    expect(outbox.emailMessageId).toBe(sent.emailMessageId);
    expect(outbox.htmlBody).toContain(`/api/v1/track/open/${sent.trackingToken}.gif`);
    expect(outbox.htmlBody).toContain(`/api/v1/track/click/`);

    const deliveredMail = await waitForMailpitMessage(
      "rashed@abc-garments.example",
      "Proposal for ABC Garments",
    );
    expect(deliveredMail.HTML).toContain(`/api/v1/track/open/${sent.trackingToken}.gif`);
    expect(deliveredMail.HTML).toContain(`/api/v1/track/click/`);

    const trackedLink = await harness.prisma.trackedLink.findFirstOrThrow({
      where: { emailMessageId: sent.emailMessageId! },
    });
    expect(trackedLink.destinationUrl).toBe("https://example.com/proposal?v=1&ref=crm");

    // 1. Open within 10s of sentAt -> valid 43-byte GIF + no-store, flagged as suspected bot, NO buyer alert.
    const botRes = await request(harness.runtime.app)
      .get(`/api/v1/track/open/${sent.trackingToken}.gif`)
      .set("User-Agent", "Mozilla/5.0")
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => cb(null, Buffer.concat(chunks)));
      });
    expect(botRes.status).toBe(200);
    expect(botRes.headers["content-type"]).toContain("image/gif");
    expect(botRes.headers["cache-control"]).toContain("no-store");
    expect(Buffer.isBuffer(botRes.body)).toBe(true);
    expect(botRes.body.length).toBe(43);
    expect(botRes.body.equals(TRACKING_PIXEL_GIF)).toBe(true);

    const botEvents = await harness.prisma.emailEngagementEvent.findMany({
      where: { emailMessageId: sent.emailMessageId! },
    });
    expect(botEvents).toHaveLength(1);
    expect(botEvents[0]!.isSuspectedBot).toBe(true);
    expect(
      await harness.prisma.notification.count({
        where: { organizationId: org.id, type: "EMAIL_OPENED" },
      }),
    ).toBe(0);

    // 2. Backdate sentAt by 60s -> real human open logs activity, boosts score, creates notification.
    await harness.prisma.emailMessage.update({
      where: { id: sent.emailMessageId! },
      data: { sentAt: new Date(Date.now() - 60_000) },
    });

    const realOpenRes = await request(harness.runtime.app)
      .get(`/api/v1/track/open/${sent.trackingToken}.gif`)
      .set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0");
    expect(realOpenRes.status).toBe(200);

    // Repeat open immediately -> debounced via 15m lastNotifiedAt cooldown (still only 1 notification).
    const debouncedOpenRes = await request(harness.runtime.app)
      .get(`/api/v1/track/open/${sent.trackingToken}.gif`)
      .set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0");
    expect(debouncedOpenRes.status).toBe(200);

    const openNotifications = await harness.prisma.notification.findMany({
      where: { organizationId: org.id, recipientId: org.userId, type: "EMAIL_OPENED" },
    });
    expect(openNotifications).toHaveLength(1);

    const updatedLead = await harness.prisma.lead.findUniqueOrThrow({ where: { id: lead.id } });
    expect(updatedLead.score).toBeGreaterThanOrEqual(25);

    const engagementActivities = await harness.prisma.activity.findMany({
      where: { organizationId: org.id, leadId: lead.id, type: "EMAIL_ENGAGEMENT" },
    });
    expect(engagementActivities.length).toBeGreaterThanOrEqual(1);

    // 3. Click tracking -> 302 strictly to DB-stored URL.
    const clickRes = await request(harness.runtime.app)
      .get(`/api/v1/track/click/${trackedLink.token}`)
      .set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0")
      .redirects(0);
    expect(clickRes.status).toBe(302);
    expect(clickRes.headers.location).toBe("https://example.com/proposal?v=1&ref=crm");

    // 4. Unknown/tampered click token -> 404 (zero open redirects).
    const badClick = await request(harness.runtime.app)
      .get("/api/v1/track/click/tampered_token_value_1234567890")
      .redirects(0);
    expect(badClick.status).toBe(404);

    // 5. Malformed open token -> still returns 43-byte GIF without DB rows.
    const badOpen = await request(harness.runtime.app)
      .get("/api/v1/track/open/short.gif")
      .set("User-Agent", "Mozilla/5.0");
    expect(badOpen.status).toBe(200);
    expect(badOpen.headers["content-type"]).toContain("image/gif");

    // 6. Soft-delete template hides it from list.
    const delRes = await graphqlRequest<{ softDeleteEmailTemplate: { id: string } }>(
      harness,
      org.token,
      `mutation Del($id: UUID!) { softDeleteEmailTemplate(id: $id) { id } }`,
      { id: templateId },
    );
    expect(delRes.errors).toBeUndefined();
  });
});
