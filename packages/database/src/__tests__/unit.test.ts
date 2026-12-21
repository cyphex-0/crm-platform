import { describe, expect, it } from "vitest";
import { deriveAdvisoryLockPair } from "../locks.js";
import {
  DEFAULT_LEAD_SCORING_RULES,
  DEFAULT_ORGANIZATION_SETTINGS,
  DEFAULT_PIPELINE_STAGES,
  DEFAULT_WIN_LOSS_REASONS,
} from "../bootstrap/default-workspace-config.js";
import {
  DEFAULT_DEMO_PASSWORD,
  DEMO_ACCOUNTS,
  isDemoSeedDisabled,
  resolveDemoPassword,
} from "../bootstrap/demo-seed.js";

const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;

describe("deriveAdvisoryLockPair", () => {
  it("returns a deterministic pair of signed 32-bit integers for the same key", () => {
    const first = deriveAdvisoryLockPair("workspace:bootstrap:org-123");
    const second = deriveAdvisoryLockPair("workspace:bootstrap:org-123");

    expect(first).toEqual(second);
    expect(first).toHaveLength(2);

    for (const part of first) {
      expect(Number.isInteger(part)).toBe(true);
      expect(part).toBeGreaterThanOrEqual(INT32_MIN);
      expect(part).toBeLessThanOrEqual(INT32_MAX);
    }
  });

  it("produces distinct pairs for different lock keys", () => {
    const pairA = deriveAdvisoryLockPair("lock:alpha");
    const pairB = deriveAdvisoryLockPair("lock:beta");

    expect(pairA).not.toEqual(pairB);
  });
});

describe("default-workspace-config", () => {
  it("defines valid DEFAULT_ORGANIZATION_SETTINGS", () => {
    expect(DEFAULT_ORGANIZATION_SETTINGS.defaultCurrency).toBe("USD");
    expect(DEFAULT_ORGANIZATION_SETTINGS.renewalAlertLeadDaysJson.length).toBeGreaterThan(0);
    expect(DEFAULT_ORGANIZATION_SETTINGS.activityOutcomeTagsJson.length).toBeGreaterThan(0);
    expect(DEFAULT_ORGANIZATION_SETTINGS.leadScoreHotThreshold).toBeGreaterThan(
      DEFAULT_ORGANIZATION_SETTINGS.leadScoreWarmThreshold,
    );
    expect(typeof DEFAULT_ORGANIZATION_SETTINGS.rolePoliciesJson.repCanReopenClosedDeals).toBe(
      "boolean",
    );
  });

  it("defines non-empty DEFAULT_PIPELINE_STAGES with required flags", () => {
    expect(DEFAULT_PIPELINE_STAGES.length).toBeGreaterThan(0);

    const initialQualified = DEFAULT_PIPELINE_STAGES.filter((stage) => stage.isInitialQualified);
    const closedWon = DEFAULT_PIPELINE_STAGES.filter((stage) => stage.isClosed && stage.isWon);
    const closedLost = DEFAULT_PIPELINE_STAGES.filter((stage) => stage.isClosed && !stage.isWon);

    expect(initialQualified).toHaveLength(1);
    expect(closedWon.length).toBeGreaterThanOrEqual(1);
    expect(closedLost.length).toBeGreaterThanOrEqual(1);

    const slugs = new Set(DEFAULT_PIPELINE_STAGES.map((stage) => stage.slug));
    expect(slugs.size).toBe(DEFAULT_PIPELINE_STAGES.length);
  });

  it("defines non-empty DEFAULT_WIN_LOSS_REASONS covering both WON and LOST", () => {
    expect(DEFAULT_WIN_LOSS_REASONS.length).toBeGreaterThan(0);

    const wonReasons = DEFAULT_WIN_LOSS_REASONS.filter((reason) => reason.type === "WON");
    const lostReasons = DEFAULT_WIN_LOSS_REASONS.filter((reason) => reason.type === "LOST");

    expect(wonReasons.length).toBeGreaterThan(0);
    expect(lostReasons.length).toBeGreaterThan(0);
    for (const reason of DEFAULT_WIN_LOSS_REASONS) {
      expect(reason.label.length).toBeGreaterThan(0);
    }
  });

  it("defines non-empty DEFAULT_LEAD_SCORING_RULES with required fields", () => {
    expect(DEFAULT_LEAD_SCORING_RULES.length).toBeGreaterThan(0);

    for (const rule of DEFAULT_LEAD_SCORING_RULES) {
      expect(rule.name.length).toBeGreaterThan(0);
      expect(rule.ruleType.length).toBeGreaterThan(0);
      expect(typeof rule.conditionJson).toBe("object");
      expect(Number.isInteger(rule.points)).toBe(true);
    }
  });
});

describe("demo-seed config helpers", () => {
  it("defines all 3 unique CRM role accounts with routing enabled on REP", () => {
    expect(DEMO_ACCOUNTS).toHaveLength(3);
    expect(DEMO_ACCOUNTS.map((a) => a.role)).toEqual(["ADMIN", "MANAGER", "REP"]);
    expect(DEMO_ACCOUNTS.map((a) => a.email)).toEqual([
      "admin@bizpilot.demo",
      "manager@bizpilot.demo",
      "rep@bizpilot.demo",
    ]);
    const rep = DEMO_ACCOUNTS.find((a) => a.role === "REP");
    expect(rep?.isRoutingEligible).toBe(true);
    expect(rep?.isAvailableForRouting).toBe(true);
  });

  it("resolves demo password across dev and production with explicit override support", () => {
    expect(resolveDemoPassword({})).toBe(DEFAULT_DEMO_PASSWORD);
    expect(resolveDemoPassword({ NODE_ENV: "production" })).toBe(DEFAULT_DEMO_PASSWORD);
    expect(resolveDemoPassword({ SEED_DEMO_PASSWORD: "   " })).toBe(DEFAULT_DEMO_PASSWORD);
    expect(resolveDemoPassword({ SEED_DEMO_PASSWORD: "CustomPassword!99" })).toBe(
      "CustomPassword!99",
    );
  });

  it("only disables demo seeding when DISABLE_DEMO_SEED is explicitly true or 1", () => {
    expect(isDemoSeedDisabled({})).toBe(false);
    expect(isDemoSeedDisabled({ NODE_ENV: "production" })).toBe(false);
    expect(isDemoSeedDisabled({ DISABLE_DEMO_SEED: "false" })).toBe(false);
    expect(isDemoSeedDisabled({ DISABLE_DEMO_SEED: "0" })).toBe(false);
    expect(isDemoSeedDisabled({ DISABLE_DEMO_SEED: "true" })).toBe(true);
    expect(isDemoSeedDisabled({ DISABLE_DEMO_SEED: "1" })).toBe(true);
  });
});
