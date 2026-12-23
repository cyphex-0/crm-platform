import http from "k6/http";
import { check } from "k6";
import { Counter } from "k6/metrics";

/**
 * BizPilot CRM — Load Test: Kanban Concurrent Drag Contention
 * Target SLA: 25 concurrent updates racing on the same deal version produce
 * clean VERSION_CONFLICT errors, 0% 5xx, and zero corrupt stage histories.
 *
 * Run:
 *   k6 run -e API_URL=http://localhost:4000 -e ACCESS_TOKEN=<jwt> -e DEAL_ID=<uuid> -e TARGET_STAGE_ID=<uuid> -e EXPECTED_VERSION=1 tests/load/kanban-drag-contention.k6.js
 */
export const options = {
  scenarios: {
    drag_race: {
      executor: "per-vu-iterations",
      vus: 25,
      iterations: 1,
      maxDuration: "30s",
    },
  },
  thresholds: {
    http_req_failed: ["rate==0"],
  },
};

const conflicts = new Counter("kanban_version_conflicts");
const successes = new Counter("kanban_move_successes");

const API_URL = (__ENV.API_URL || "http://localhost:4000").replace(/\/+$/, "");
const ACCESS_TOKEN = __ENV.ACCESS_TOKEN || "";
const DEAL_ID = __ENV.DEAL_ID || "";
const TARGET_STAGE_ID = __ENV.TARGET_STAGE_ID || "";
const EXPECTED_VERSION = Number(__ENV.EXPECTED_VERSION || 1);

export default function () {
  const query = JSON.stringify({
    query: `mutation Move($input: MoveDealStageInput!) {
      moveDealStage(input: $input) { id version stageId }
    }`,
    variables: {
      input: {
        dealId: DEAL_ID,
        targetStageId: TARGET_STAGE_ID,
        expectedVersion: EXPECTED_VERSION,
      },
    },
  });

  const res = http.post(`${API_URL}/graphql`, query, {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ACCESS_TOKEN}`,
    },
  });

  const ok = check(res, {
    "HTTP 200 (no 5xx)": (r) => r.status === 200,
  });

  if (ok) {
    const body = res.json();
    const errors = body && body.errors;
    if (
      Array.isArray(errors) &&
      errors.some((e) => e.extensions && e.extensions.code === "VERSION_CONFLICT")
    ) {
      conflicts.add(1);
    } else if (body && body.data && body.data.moveDealStage) {
      successes.add(1);
    }
  }
}
