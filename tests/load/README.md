# BizPilot CRM — `k6` Load & Stress Benchmark Suite

These scripts verify the Phase 9 concurrency, throughput, and backpressure SLAs defined in `implementation_plan.md` §13.2.

## Prerequisites

- Install [`k6`](https://grafana.com/docs/k6/latest/set-up/install-k6/) locally, **or** run via Docker:
  ```bash
  docker run --rm -i --network=host grafana/k6 run - < tests/load/public-lead-round-robin.k6.js
  ```

## Scripts

| Script                          | Target SLA                                                      | Invocation                                                                                                                                                                |
| :------------------------------ | :-------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `public-lead-round-robin.k6.js` | 100 VUs, 0% 5xx, `p95 < 400ms`                                  | `k6 run -e API_URL=http://localhost:4000 -e PUBLIC_KEY=<key> tests/load/public-lead-round-robin.k6.js`                                                                    |
| `kanban-drag-contention.k6.js`  | 25 racing updates, clean `VERSION_CONFLICT`, 0% 5xx             | `k6 run -e API_URL=http://localhost:4000 -e ACCESS_TOKEN=<jwt> -e DEAL_ID=<uuid> -e TARGET_STAGE_ID=<uuid> -e EXPECTED_VERSION=1 tests/load/kanban-drag-contention.k6.js` |
| `csv-import-10k.k6.js`          | 10,000-row streaming import, `< +150MB RSS`                     | `k6 run -e API_URL=http://localhost:4000 -e ACCESS_TOKEN=<jwt> tests/load/csv-import-10k.k6.js`                                                                           |
| `pdf-burst-semaphore.k6.js`     | 20 concurrent PDF renders, `200` or `503 Retry-After`, zero OOM | `k6 run -e API_URL=http://localhost:4000 -e ACCESS_TOKEN=<jwt> -e QUOTATION_ID=<uuid> tests/load/pdf-burst-semaphore.k6.js`                                               |
