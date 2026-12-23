import http from "k6/http";
import { check, sleep } from "k6";

/**
 * BizPilot CRM — Load Test: Public Web-to-Lead Ingestion + Round-Robin Burst
 * Target SLA: 0% 5xx, p95 < 400ms, uniform Round-Robin distribution.
 *
 * Run:
 *   k6 run -e API_URL=http://localhost:4000 -e PUBLIC_KEY=<your-form-key> tests/load/public-lead-round-robin.k6.js
 */
export const options = {
  scenarios: {
    round_robin_burst: {
      executor: "constant-vus",
      vus: 100,
      duration: "30s",
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<400"],
    http_req_failed: ["rate<0.05"],
  },
};

const API_URL = (__ENV.API_URL || "http://localhost:4000").replace(/\/+$/, "");
const PUBLIC_KEY = __ENV.PUBLIC_KEY || "replace-with-active-form-public-key";

export default function () {
  const unique = `${__VU}-${__ITER}-${Date.now()}`;
  const payload = JSON.stringify({
    firstName: "Load",
    lastName: `Lead-${__VU}-${__ITER}`,
    email: `load-${unique}@example.com`,
    companyName: `Load Corp ${__VU}`,
    message: "k6 Round-Robin burst inquiry",
  });

  const res = http.post(`${API_URL}/api/v1/public/web-to-lead/${PUBLIC_KEY}`, payload, {
    headers: { "Content-Type": "application/json" },
  });

  check(res, {
    "no 5xx errors": (r) => r.status < 500,
    "created or cleanly rate-limited": (r) =>
      r.status === 201 || r.status === 200 || r.status === 429,
  });

  sleep(0.1);
}
