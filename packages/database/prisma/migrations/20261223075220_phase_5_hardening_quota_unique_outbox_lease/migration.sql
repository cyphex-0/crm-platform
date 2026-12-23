-- AlterTable
ALTER TABLE "EmailOutbox" ADD COLUMN     "processingStartedAt" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "EmailOutbox_status_processingStartedAt_idx" ON "EmailOutbox"("status", "processingStartedAt");

-- CreateIndex (partial unique index: PostgreSQL treats NULL != NULL in standard UNIQUE constraints)
CREATE UNIQUE INDEX "SalesQuota_org_team_period_key"
ON "SalesQuota"("organizationId", "periodType", "periodStart")
WHERE "scope" = 'TEAM';
