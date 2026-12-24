import { createHash } from "node:crypto";
import { disconnectPrisma } from "@bizpilot/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type {
  GoogleOidcAdapter,
  VerifiedGoogleIdentity,
} from "../modules/auth/google-oauth.service.js";
import { createLiveTestHarness, type LiveTestHarness } from "./phase1-helpers.js";

const TEST_CLIENT_ID = "test-google-client-id.apps.googleusercontent.com";
const TEST_CLIENT_SECRET = "test-google-client-secret-value";
const TEST_ORIGIN = "http://localhost:3000";

function extractCookie(setCookies: string[], name: string): string | undefined {
  const match = setCookies.find((c) => c.startsWith(`${name}=`));
  return match ? match.split(";")[0] : undefined;
}

function createFakeOidcAdapter(): {
  adapter: GoogleOidcAdapter;
  setNextIdentity: (identity: VerifiedGoogleIdentity) => void;
  getLastExchange: () => { code: string; codeVerifier: string; redirectUri: string } | null;
  setFailExchange: (fail: boolean) => void;
} {
  let nextIdentity: VerifiedGoogleIdentity = {
    sub: "google-sub-default",
    email: "default@example.com",
    emailVerified: true,
    fullName: "Default User",
  };
  let lastExchange: { code: string; codeVerifier: string; redirectUri: string } | null = null;
  let failExchange = false;

  return {
    adapter: {
      async exchangeCodeForIdToken({ code, codeVerifier, redirectUri }) {
        lastExchange = { code, codeVerifier, redirectUri };
        if (failExchange) {
          throw new Error("Simulated token exchange failure");
        }
        return "fake-id-token";
      },
      async verifyIdToken({ expectedAudience, expectedNonce }) {
        if (expectedAudience !== TEST_CLIENT_ID) {
          throw new Error("Audience mismatch");
        }
        if (!expectedNonce) {
          throw new Error("Missing nonce");
        }
        return nextIdentity;
      },
    },
    setNextIdentity: (identity) => {
      nextIdentity = identity;
    },
    getLastExchange: () => lastExchange,
    setFailExchange: (fail) => {
      failExchange = fail;
    },
  };
}

describe("Google OAuth 2.0 + PKCE + OIDC flow", () => {
  const fakeOidc = createFakeOidcAdapter();
  let disabledHarness: LiveTestHarness;
  let harness: LiveTestHarness;

  beforeAll(async () => {
    disabledHarness = await createLiveTestHarness({
      envOverrides: {
        GOOGLE_CLIENT_ID: "",
        GOOGLE_CLIENT_SECRET: "",
      },
    });
    harness = await createLiveTestHarness({
      envOverrides: {
        GOOGLE_CLIENT_ID: TEST_CLIENT_ID,
        GOOGLE_CLIENT_SECRET: TEST_CLIENT_SECRET,
      },
      googleOidcAdapter: fakeOidc.adapter,
    });
  });

  afterAll(async () => {
    await Promise.all([disabledHarness?.close(), harness?.close()]);
    await disconnectPrisma();
  });

  it("gracefully disables Google endpoints when credentials are not configured", async () => {
    const providersRes = await request(disabledHarness.runtime.app).get("/api/v1/auth/providers");
    expect(providersRes.status).toBe(200);
    expect(providersRes.body).toEqual({ googleEnabled: false });

    const startRes = await request(disabledHarness.runtime.app).get("/api/v1/auth/google");
    expect(startRes.status).toBe(503);

    const onboardingRes = await request(disabledHarness.runtime.app).get(
      "/api/v1/auth/google/onboarding",
    );
    expect(onboardingRes.status).toBe(503);

    const completeRes = await request(disabledHarness.runtime.app)
      .post("/api/v1/auth/google/complete-signup")
      .set("Origin", TEST_ORIGIN)
      .set("X-BizPilot-Client", "web")
      .send({ organizationName: "Disabled Org" });
    expect(completeRes.status).toBe(503);

    const cbRes = await request(disabledHarness.runtime.app).get(
      "/api/v1/auth/google/callback?code=abc&state=xyz",
    );
    expect(cbRes.status).toBe(302);
    expect(cbRes.headers["location"]).toBe(`${TEST_ORIGIN}/login?oauthError=disabled`);
  });

  it("starts PKCE S256 flow with state, nonce, and HttpOnly SameSite=Lax tx cookie", async () => {
    const providersRes = await request(harness.runtime.app).get("/api/v1/auth/providers");
    expect(providersRes.status).toBe(200);
    expect(providersRes.body).toEqual({ googleEnabled: true });

    const startRes = await request(harness.runtime.app).get(
      "/api/v1/auth/google?intent=login&redirect=/pipeline",
    );
    expect(startRes.status).toBe(302);

    const location = new URL(startRes.headers["location"] as string);
    expect(location.origin).toBe("https://accounts.google.com");
    expect(location.searchParams.get("client_id")).toBe(TEST_CLIENT_ID);
    expect(location.searchParams.get("redirect_uri")).toBe(
      `${TEST_ORIGIN}/api/v1/auth/google/callback`,
    );
    expect(location.searchParams.get("code_challenge_method")).toBe("S256");
    expect(location.searchParams.get("code_challenge")).toBeTruthy();
    expect(location.searchParams.get("state")).toBeTruthy();
    expect(location.searchParams.get("nonce")).toBeTruthy();

    const setCookies = (startRes.headers["set-cookie"] as unknown as string[] | undefined) ?? [];
    const txCookieHeader = setCookies.find((c) => c.startsWith("bp_google_oauth_tx="));
    expect(txCookieHeader).toBeDefined();
    expect(txCookieHeader).toContain("HttpOnly");
    expect(txCookieHeader).toContain("SameSite=Lax");
    expect(txCookieHeader).toContain("Path=/api/v1/auth/google");
  });

  it("rejects CSRF state mismatch and handles user cancellation", async () => {
    const startRes = await request(harness.runtime.app).get("/api/v1/auth/google?intent=login");
    const txCookie = extractCookie(
      (startRes.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;

    const mismatchRes = await request(harness.runtime.app)
      .get("/api/v1/auth/google/callback?code=fake-code&state=wrong-state")
      .set("Cookie", [txCookie]);
    expect(mismatchRes.status).toBe(302);
    expect(mismatchRes.headers["location"]).toBe(`${TEST_ORIGIN}/login?oauthError=invalid_state`);

    const cancelRes = await request(harness.runtime.app)
      .get("/api/v1/auth/google/callback?error=access_denied")
      .set("Cookie", [txCookie]);
    expect(cancelRes.status).toBe(302);
    expect(cancelRes.headers["location"]).toBe(`${TEST_ORIGIN}/login?oauthError=cancelled`);
  });

  it("rejects unverified Google email and prevents tx cookie replay", async () => {
    const startRes = await request(harness.runtime.app).get("/api/v1/auth/google?intent=login");
    const authUrl = new URL(startRes.headers["location"] as string);
    const state = authUrl.searchParams.get("state")!;
    const challenge = authUrl.searchParams.get("code_challenge")!;
    const txCookie = extractCookie(
      (startRes.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;

    fakeOidc.setNextIdentity({
      sub: `unverified-${Date.now()}`,
      email: `unverified-${Date.now()}@example.com`,
      emailVerified: false,
      fullName: "Unverified User",
    });

    const cbRes = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=code-1&state=${encodeURIComponent(state)}`)
      .set("Cookie", [txCookie]);
    expect(cbRes.status).toBe(302);
    expect(cbRes.headers["location"]).toBe(`${TEST_ORIGIN}/login?oauthError=unverified_email`);

    // Verify PKCE verifier hashes to the issued challenge
    const exchange = fakeOidc.getLastExchange();
    expect(exchange).not.toBeNull();
    const computedChallenge = createHash("sha256")
      .update(exchange!.codeVerifier, "utf8")
      .digest("base64url");
    expect(computedChallenge).toBe(challenge);

    // Replay of the same tx cookie & state must fail
    const replayRes = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=code-2&state=${encodeURIComponent(state)}`)
      .set("Cookie", [txCookie]);
    expect(replayRes.status).toBe(302);
    expect(replayRes.headers["location"]).toBe(`${TEST_ORIGIN}/login?oauthError=invalid_state`);
  });

  it("onboards a brand-new Google user, preserves cookie on slug conflict, blocks replay, and safely handles password login", async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const email = `google-new-${suffix}@acme-test.local`;
    const sub = `google-sub-new-${suffix}`;
    const orgSlug = `google-org-${suffix}`;

    // 1. Seed a conflicting org slug to test slug-conflict cookie preservation
    const existingSlug = `taken-slug-${suffix}`;
    await harness.prisma.organization.create({
      data: { name: "Taken Org", slug: existingSlug, status: "ACTIVE" },
    });

    const startRes = await request(harness.runtime.app).get("/api/v1/auth/google?intent=register");
    const state = new URL(startRes.headers["location"] as string).searchParams.get("state")!;
    const txCookie = extractCookie(
      (startRes.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;

    fakeOidc.setNextIdentity({
      sub,
      email,
      emailVerified: true,
      fullName: "Nadia Karim",
    });

    const cbRes = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=new-user-code&state=${encodeURIComponent(state)}`)
      .set("Cookie", [txCookie]);

    expect(cbRes.status).toBe(302);
    expect(cbRes.headers["location"]).toBe(`${TEST_ORIGIN}/auth/google-setup`);
    const onboardingCookie = extractCookie(
      (cbRes.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_onboarding",
    )!;
    expect(onboardingCookie).toBeDefined();

    // 2. Onboarding context endpoint returns verified email & name without URL PII
    const contextRes = await request(harness.runtime.app)
      .get("/api/v1/auth/google/onboarding")
      .set("Cookie", [onboardingCookie]);
    expect(contextRes.status).toBe(200);
    expect(contextRes.body).toEqual({ email, fullName: "Nadia Karim" });

    // 3. Slug conflict returns 409 and preserves onboarding cookie
    const conflictRes = await request(harness.runtime.app)
      .post("/api/v1/auth/google/complete-signup")
      .set("Origin", TEST_ORIGIN)
      .set("X-BizPilot-Client", "web")
      .set("Cookie", [onboardingCookie])
      .send({ organizationName: "Taken Org", organizationSlug: existingSlug });
    expect(conflictRes.status).toBe(409);
    const conflictCookies = (conflictRes.headers["set-cookie"] as unknown as string[]) ?? [];
    expect(conflictCookies.some((c) => c.startsWith("bp_google_onboarding=;"))).toBe(false);

    // 4. Retry with unique slug succeeds atomically
    const signupRes = await request(harness.runtime.app)
      .post("/api/v1/auth/google/complete-signup")
      .set("Origin", TEST_ORIGIN)
      .set("X-BizPilot-Client", "web")
      .set("Cookie", [onboardingCookie])
      .send({
        organizationName: "Nadia Ventures",
        organizationSlug: orgSlug,
        defaultCurrency: "EUR",
        timezone: "Europe/Berlin",
      });
    expect(signupRes.status).toBe(201);
    expect(signupRes.body.accessToken).toBeTypeOf("string");
    expect(signupRes.body.user).toMatchObject({ email, fullName: "Nadia Karim", role: "ADMIN" });

    const createdUser = await harness.prisma.user.findUnique({ where: { googleSub: sub } });
    expect(createdUser).not.toBeNull();
    expect(createdUser?.passwordHash).toBeNull();

    const settings = await harness.prisma.organizationSettings.findUnique({
      where: { organizationId: createdUser!.organizationId },
    });
    expect(settings?.defaultCurrency).toBe("EUR");
    expect(settings?.timezone).toBe("Europe/Berlin");

    // 5. Replaying the onboarding cookie fails with 401
    const replaySignup = await request(harness.runtime.app)
      .post("/api/v1/auth/google/complete-signup")
      .set("Origin", TEST_ORIGIN)
      .set("X-BizPilot-Client", "web")
      .set("Cookie", [onboardingCookie])
      .send({ organizationName: "Replay Org", organizationSlug: `replay-${suffix}` });
    expect(replaySignup.status).toBe(401);

    // 6. Password login attempt on Google-only account returns non-enumerating 401 (no Argon2 crash)
    const passwordRes = await request(harness.runtime.app)
      .post("/api/v1/auth/login")
      .send({ email, password: "SomePassword123!" });
    expect(passwordRes.status).toBe(401);
    expect(passwordRes.body.error?.message).toBe("Invalid email or password");

    // 7. Subsequent login by existing googleSub succeeds and logs USER_LOGIN_GOOGLE
    const reloginStart = await request(harness.runtime.app).get(
      "/api/v1/auth/google?intent=login&redirect=/leads",
    );
    const reloginState = new URL(reloginStart.headers["location"] as string).searchParams.get(
      "state",
    )!;
    const reloginTx = extractCookie(
      (reloginStart.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;

    const reloginCb = await request(harness.runtime.app)
      .get(
        `/api/v1/auth/google/callback?code=relogin-code&state=${encodeURIComponent(reloginState)}`,
      )
      .set("Cookie", [reloginTx]);
    expect(reloginCb.status).toBe(302);
    expect(reloginCb.headers["location"]).toBe(`${TEST_ORIGIN}/leads`);
    const reloginCookies = (reloginCb.headers["set-cookie"] as unknown as string[]) ?? [];
    expect(
      reloginCookies.some((c) => c.startsWith("bp_refresh_token=") && c.includes("HttpOnly")),
    ).toBe(true);
    expect(reloginCookies.some((c) => c.startsWith("bp_has_session=1"))).toBe(true);

    const audit = await harness.prisma.auditLog.findFirst({
      where: {
        organizationId: createdUser!.organizationId,
        actorId: createdUser!.id,
        action: "USER_LOGIN_GOOGLE",
      },
    });
    expect(audit).not.toBeNull();
  });

  it("safely links verified email, denies mismatch/deactivated users, and handles concurrent completeSignup", async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const email = `link-user-${suffix}@acme-test.local`;
    const orgSlug = `link-org-${suffix}`;

    const regRes = await request(harness.runtime.app).post("/api/v1/auth/register-workspace").send({
      organizationName: "Link Org",
      organizationSlug: orgSlug,
      fullName: "Link Admin",
      email,
      password: "StrongPassword!123",
    });
    expect(regRes.status).toBe(201);
    const userId = regRes.body.user.id as string;
    const orgId = regRes.body.organization.id as string;

    // 1. Link Google by verified email
    const start1 = await request(harness.runtime.app).get("/api/v1/auth/google?intent=login");
    const state1 = new URL(start1.headers["location"] as string).searchParams.get("state")!;
    const tx1 = extractCookie(
      (start1.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;
    const linkedSub = `linked-sub-${suffix}`;
    fakeOidc.setNextIdentity({
      sub: linkedSub,
      email,
      emailVerified: true,
      fullName: "Link Admin",
    });

    const cb1 = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=link-code&state=${encodeURIComponent(state1)}`)
      .set("Cookie", [tx1]);
    expect(cb1.status).toBe(302);
    expect(cb1.headers["location"]).toBe(`${TEST_ORIGIN}/dashboard`);

    const linkAudit = await harness.prisma.auditLog.findFirst({
      where: { organizationId: orgId, actorId: userId, action: "USER_GOOGLE_LINKED" },
    });
    expect(linkAudit).not.toBeNull();

    // 2. Reject different googleSub claiming the same email
    const start2 = await request(harness.runtime.app).get("/api/v1/auth/google?intent=login");
    const state2 = new URL(start2.headers["location"] as string).searchParams.get("state")!;
    const tx2 = extractCookie(
      (start2.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;
    fakeOidc.setNextIdentity({
      sub: `other-sub-${suffix}`,
      email,
      emailVerified: true,
      fullName: "Spoofer",
    });

    const cb2 = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=spoof-code&state=${encodeURIComponent(state2)}`)
      .set("Cookie", [tx2]);
    expect(cb2.status).toBe(302);
    expect(cb2.headers["location"]).toBe(`${TEST_ORIGIN}/login?oauthError=google_mismatch`);

    // 3. Reject deactivated user
    await harness.prisma.user.update({ where: { id: userId }, data: { status: "DEACTIVATED" } });
    const start3 = await request(harness.runtime.app).get("/api/v1/auth/google?intent=login");
    const state3 = new URL(start3.headers["location"] as string).searchParams.get("state")!;
    const tx3 = extractCookie(
      (start3.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;
    fakeOidc.setNextIdentity({
      sub: linkedSub,
      email,
      emailVerified: true,
      fullName: "Link Admin",
    });

    const cb3 = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=deact-code&state=${encodeURIComponent(state3)}`)
      .set("Cookie", [tx3]);
    expect(cb3.status).toBe(302);
    expect(cb3.headers["location"]).toBe(`${TEST_ORIGIN}/login?oauthError=deactivated`);

    // 4. Concurrent completeSignup with the same onboarding cookie maps cleanly to 409/401 (never 500)
    const raceEmail = `race-${suffix}@acme-test.local`;
    const raceSub = `race-sub-${suffix}`;
    const startRace = await request(harness.runtime.app).get("/api/v1/auth/google?intent=register");
    const stateRace = new URL(startRace.headers["location"] as string).searchParams.get("state")!;
    const txRace = extractCookie(
      (startRace.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;
    fakeOidc.setNextIdentity({
      sub: raceSub,
      email: raceEmail,
      emailVerified: true,
      fullName: "Race User",
    });
    const cbRace = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=race-code&state=${encodeURIComponent(stateRace)}`)
      .set("Cookie", [txRace]);
    const raceCookie = extractCookie(
      (cbRace.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_onboarding",
    )!;

    const [r1, r2] = await Promise.all([
      request(harness.runtime.app)
        .post("/api/v1/auth/google/complete-signup")
        .set("Origin", TEST_ORIGIN)
        .set("X-BizPilot-Client", "web")
        .set("Cookie", [raceCookie])
        .send({ organizationName: "Race Org A", organizationSlug: `race-a-${suffix}` }),
      request(harness.runtime.app)
        .post("/api/v1/auth/google/complete-signup")
        .set("Origin", TEST_ORIGIN)
        .set("X-BizPilot-Client", "web")
        .set("Cookie", [raceCookie])
        .send({ organizationName: "Race Org B", organizationSlug: `race-b-${suffix}` }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses[0]).toBe(201);
    expect([401, 409]).toContain(statuses[1]);
  });

  it("handles invite acceptance via Google, keeping token on email mismatch and rejecting reuse", async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const adminEmail = `inv-admin-${suffix}@acme-test.local`;
    const inviteeEmail = `inv-rep-${suffix}@acme-test.local`;

    const regRes = await request(harness.runtime.app)
      .post("/api/v1/auth/register-workspace")
      .send({
        organizationName: "Invite Org",
        organizationSlug: `invite-org-${suffix}`,
        fullName: "Invite Admin",
        email: adminEmail,
        password: "StrongPassword!123",
      });
    expect(regRes.status).toBe(201);
    const orgId = regRes.body.organization.id as string;
    const adminId = regRes.body.user.id as string;

    // Create a pending invitation with a known raw token
    const rawInviteToken = `raw-invite-token-${suffix}`;
    const tokenHash = createHash("sha256").update(rawInviteToken, "utf8").digest("hex");
    await harness.prisma.invitation.create({
      data: {
        organizationId: orgId,
        email: inviteeEmail,
        normalizedEmail: inviteeEmail.toLowerCase(),
        role: "REP",
        tokenHash,
        invitedById: adminId,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    // 1. Mismatched Google email keeps user on /accept-invite?token=...
    const mismatchStart = await request(harness.runtime.app).get(
      `/api/v1/auth/google?intent=invite&inviteToken=${encodeURIComponent(rawInviteToken)}`,
    );
    const mismatchState = new URL(mismatchStart.headers["location"] as string).searchParams.get(
      "state",
    )!;
    const mismatchTx = extractCookie(
      (mismatchStart.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;
    fakeOidc.setNextIdentity({
      sub: `wrong-invite-sub-${suffix}`,
      email: `wrong-${suffix}@other.local`,
      emailVerified: true,
      fullName: "Wrong Person",
    });

    const mismatchCb = await request(harness.runtime.app)
      .get(
        `/api/v1/auth/google/callback?code=mismatch-code&state=${encodeURIComponent(mismatchState)}`,
      )
      .set("Cookie", [mismatchTx]);
    expect(mismatchCb.status).toBe(302);
    const mismatchLoc = new URL(mismatchCb.headers["location"] as string);
    expect(mismatchLoc.pathname).toBe("/accept-invite");
    expect(mismatchLoc.searchParams.get("token")).toBe(rawInviteToken);
    expect(mismatchLoc.searchParams.get("oauthError")).toBe("invite_email_mismatch");

    // 2. Matching Google email accepts invite and creates REP user
    const okStart = await request(harness.runtime.app).get(
      `/api/v1/auth/google?intent=invite&inviteToken=${encodeURIComponent(rawInviteToken)}`,
    );
    const okState = new URL(okStart.headers["location"] as string).searchParams.get("state")!;
    const okTx = extractCookie(
      (okStart.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;
    fakeOidc.setNextIdentity({
      sub: `invitee-sub-${suffix}`,
      email: inviteeEmail,
      emailVerified: true,
      fullName: "Invited Rep",
    });

    const okCb = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=ok-invite-code&state=${encodeURIComponent(okState)}`)
      .set("Cookie", [okTx]);
    expect(okCb.status).toBe(302);
    expect(okCb.headers["location"]).toBe(`${TEST_ORIGIN}/dashboard`);

    const invitedUser = await harness.prisma.user.findUnique({
      where: { normalizedEmail: inviteeEmail.toLowerCase() },
    });
    expect(invitedUser).not.toBeNull();
    expect(invitedUser?.organizationId).toBe(orgId);
    expect(invitedUser?.role).toBe("REP");
    expect(invitedUser?.passwordHash).toBeNull();

    // 3. Reusing already-accepted invite redirects with oauthError=invite_invalid
    const reuseStart = await request(harness.runtime.app).get(
      `/api/v1/auth/google?intent=invite&inviteToken=${encodeURIComponent(rawInviteToken)}`,
    );
    const reuseState = new URL(reuseStart.headers["location"] as string).searchParams.get("state")!;
    const reuseTx = extractCookie(
      (reuseStart.headers["set-cookie"] as unknown as string[]) ?? [],
      "bp_google_oauth_tx",
    )!;

    const reuseCb = await request(harness.runtime.app)
      .get(`/api/v1/auth/google/callback?code=reuse-code&state=${encodeURIComponent(reuseState)}`)
      .set("Cookie", [reuseTx]);
    expect(reuseCb.status).toBe(302);
    const reuseLoc = new URL(reuseCb.headers["location"] as string);
    expect(reuseLoc.pathname).toBe("/accept-invite");
    expect(reuseLoc.searchParams.get("oauthError")).toBe("invite_invalid");
  });
});
