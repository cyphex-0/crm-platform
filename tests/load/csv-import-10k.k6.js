import http from "k6/http";
import { check } from "k6";

/**
 * BizPilot CRM — Stress Test: Streaming Bulk CSV Import (10,000 rows)
 * Target SLA: Bounded memory (< +150MB RSS observed on server /metrics), zero OOM, clean completion.
 *
 * Run:
 *   k6 run -e API_URL=http://localhost:4000 -e ACCESS_TOKEN=<jwt> tests/load/csv-import-10k.k6.js
 */
export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    http_req_failed: ["rate==0"],
  },
};

const API_URL = (__ENV.API_URL || "http://localhost:4000").replace(/\/+$/, "");
const ACCESS_TOKEN = __ENV.ACCESS_TOKEN || "";
const ROW_COUNT = Number(__ENV.ROW_COUNT || 10000);

function buildCsvPayload(count) {
  const lines = ["firstName,lastName,email,phone,companyName,source"];
  for (let i = 1; i <= count; i++) {
    lines.push(
      `Bulk${i},User${i},bulk-${i}-${Date.now()}@example.com,+880170000${String(i).padStart(4, "0")},Bulk Co ${i},WEBSITE`,
    );
  }
  return lines.join("\n");
}

export default function () {
  const csvContent = buildCsvPayload(ROW_COUNT);
  const headers = { Authorization: `Bearer ${ACCESS_TOKEN}` };

  const inspectRes = http.post(
    `${API_URL}/api/v1/leads/import/inspect`,
    { file: http.file(csvContent, "bulk-10k.csv", "text/csv") },
    { headers },
  );

  check(inspectRes, {
    "inspect 200": (r) => r.status === 200,
  });

  if (inspectRes.status !== 200) {
    return;
  }

  const storageKey = inspectRes.json("storageKey");
  const parseRes = http.post(
    `${API_URL}/api/v1/leads/import/parse`,
    JSON.stringify({ storageKey, originalFilename: "bulk-10k.csv" }),
    { headers: { ...headers, "Content-Type": "application/json" } },
  );

  check(parseRes, {
    "parse 200": (r) => r.status === 200,
  });

  if (parseRes.status !== 200) {
    return;
  }

  const jobId = parseRes.json("jobId");
  const commitRes = http.post(
    `${API_URL}/api/v1/leads/import/${jobId}/commit`,
    JSON.stringify({ resolutions: [] }),
    { headers: { ...headers, "Content-Type": "application/json" }, timeout: "120s" },
  );

  check(commitRes, {
    "commit 200": (r) => r.status === 200,
  });
}
