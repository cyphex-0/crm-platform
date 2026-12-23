import http from "k6/http";
import { check } from "k6";
import { Counter } from "k6/metrics";

/**
 * BizPilot CRM — Stress Test: PDF Burst Semaphore
 * Target SLA: 20 simultaneous PDF downloads return strictly 200 (%PDF-) or graceful
 * 503 with Retry-After header; zero 500s or OOM crashes.
 *
 * Run:
 *   k6 run -e API_URL=http://localhost:4000 -e ACCESS_TOKEN=<jwt> -e QUOTATION_ID=<uuid> tests/load/pdf-burst-semaphore.k6.js
 */
export const options = {
  scenarios: {
    pdf_burst: {
      executor: "per-vu-iterations",
      vus: 20,
      iterations: 1,
      maxDuration: "45s",
    },
  },
};

const pdfOk = new Counter("pdf_rendered_200");
const pdfBackpressure = new Counter("pdf_semaphore_503");

const API_URL = (__ENV.API_URL || "http://localhost:4000").replace(/\/+$/, "");
const ACCESS_TOKEN = __ENV.ACCESS_TOKEN || "";
const QUOTATION_ID = __ENV.QUOTATION_ID || "";

export default function () {
  const res = http.get(`${API_URL}/api/v1/quotations/${QUOTATION_ID}/pdf`, {
    headers: { Authorization: `Bearer ${ACCESS_TOKEN}` },
    responseType: "binary",
  });

  check(res, {
    "200 or graceful 503": (r) => r.status === 200 || r.status === 503,
    "503 includes Retry-After": (r) =>
      r.status !== 503 || Boolean(r.headers["Retry-After"] || r.headers["retry-after"]),
  });

  if (res.status === 200) {
    pdfOk.add(1);
  } else if (res.status === 503) {
    pdfBackpressure.add(1);
  }
}
