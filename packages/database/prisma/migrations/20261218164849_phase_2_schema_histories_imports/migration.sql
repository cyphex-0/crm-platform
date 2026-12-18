-- CreateEnum
CREATE TYPE "CompanyLifecycleStatus" AS ENUM ('PROSPECT', 'ACTIVE_CUSTOMER', 'CHURNED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "LeadScoreTier" AS ENUM ('HOT', 'WARM', 'COLD');

-- CreateEnum
CREATE TYPE "LeadAssignmentMode" AS ENUM ('MANUAL', 'ROUND_ROBIN', 'WORKLOAD_BALANCE', 'REASSIGN_ON_DEACTIVATE', 'IMPORT');

-- CreateEnum
CREATE TYPE "CsvImportJobStatus" AS ENUM ('UPLOADED', 'PARSING', 'READY', 'COMMITTING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "CsvImportRowStatus" AS ENUM ('PENDING', 'READY', 'INVALID', 'INSERTED', 'SKIPPED', 'MERGED', 'FAILED');

-- CreateEnum
CREATE TYPE "CsvImportMatchType" AS ENUM ('NONE', 'EMAIL', 'PHONE', 'EMAIL_AND_PHONE');

-- CreateEnum
CREATE TYPE "CsvImportResolution" AS ENUM ('INSERT', 'SKIP', 'MERGE');

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "authorId" UUID,
ADD COLUMN     "deletedById" UUID,
ADD COLUMN     "editedAt" TIMESTAMPTZ(6),
ADD COLUMN     "metadataJson" JSONB,
ADD COLUMN     "outcome" VARCHAR(100);

-- AlterTable
ALTER TABLE "Company" ADD COLUMN     "addressJson" JSONB,
ADD COLUMN     "contractEndDate" DATE,
ADD COLUMN     "contractStartDate" DATE,
ADD COLUMN     "customFieldsJson" JSONB,
ADD COLUMN     "deletedById" UUID,
ADD COLUMN     "domain" VARCHAR(255),
ADD COLUMN     "expectedRenewalAmount" DECIMAL(14,2),
ADD COLUMN     "lastActivityAt" TIMESTAMPTZ(6),
ADD COLUMN     "lifecycleStatus" "CompanyLifecycleStatus" NOT NULL DEFAULT 'PROSPECT',
ADD COLUMN     "normalizedName" VARCHAR(160),
ADD COLUMN     "renewalAlertTierSent" VARCHAR(16),
ADD COLUMN     "taxId" VARCHAR(100);

-- AlterTable
ALTER TABLE "Contact" ADD COLUMN     "customFieldsJson" JSONB,
ADD COLUMN     "deletedById" UUID,
ADD COLUMN     "fullName" VARCHAR(201),
ADD COLUMN     "isPrimary" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastActivityAt" TIMESTAMPTZ(6),
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "Deal" ADD COLUMN     "amount" DECIMAL(14,2),
ADD COLUMN     "atRiskReason" TEXT,
ADD COLUMN     "atRiskSince" TIMESTAMPTZ(6),
ADD COLUMN     "baseAmount" DECIMAL(14,2),
ADD COLUMN     "closedAt" TIMESTAMPTZ(6),
ADD COLUMN     "customFieldsJson" JSONB,
ADD COLUMN     "deletedById" UUID,
ADD COLUMN     "exchangeRateToBase" DECIMAL(14,6),
ADD COLUMN     "isAtRisk" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastActivityAt" TIMESTAMPTZ(6),
ADD COLUMN     "position" DECIMAL(20,8),
ADD COLUMN     "riskAlertSentAt" TIMESTAMPTZ(6),
ADD COLUMN     "sourceDealId" UUID,
ADD COLUMN     "sourceLeadId" UUID,
ADD COLUMN     "stageEnteredAt" TIMESTAMPTZ(6),
ADD COLUMN     "winLossNote" TEXT,
ADD COLUMN     "winLossReasonId" UUID;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "convertedById" UUID,
ADD COLUMN     "customFieldsJson" JSONB,
ADD COLUMN     "customSourceLabel" VARCHAR(160),
ADD COLUMN     "deletedById" UUID,
ADD COLUMN     "fullName" VARCHAR(201),
ADD COLUMN     "jobTitle" VARCHAR(160),
ADD COLUMN     "lastActivityAt" TIMESTAMPTZ(6),
ADD COLUMN     "notesSummary" TEXT,
ADD COLUMN     "scoreBreakdownJson" JSONB,
ADD COLUMN     "scoreTier" "LeadScoreTier" NOT NULL DEFAULT 'COLD',
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "DealStageHistory" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "dealId" UUID NOT NULL,
    "fromStageId" UUID,
    "toStageId" UUID NOT NULL,
    "movedById" UUID,
    "movedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealStageHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadOwnershipHistory" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "leadId" UUID NOT NULL,
    "previousOwnerId" UUID,
    "newOwnerId" UUID,
    "changedById" UUID,
    "assignmentMode" "LeadAssignmentMode" NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadOwnershipHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsvImportJob" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "createdById" UUID,
    "storageKey" VARCHAR(512) NOT NULL,
    "originalFilename" VARCHAR(255) NOT NULL,
    "status" "CsvImportJobStatus" NOT NULL DEFAULT 'UPLOADED',
    "totalRows" INTEGER NOT NULL DEFAULT 0,
    "processedRows" INTEGER NOT NULL DEFAULT 0,
    "createdRows" INTEGER NOT NULL DEFAULT 0,
    "skippedRows" INTEGER NOT NULL DEFAULT 0,
    "mergedRows" INTEGER NOT NULL DEFAULT 0,
    "failedRows" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMPTZ(6),
    "completedAt" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "CsvImportJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CsvImportRow" (
    "id" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "rowNumber" INTEGER NOT NULL,
    "status" "CsvImportRowStatus" NOT NULL DEFAULT 'PENDING',
    "matchType" "CsvImportMatchType" NOT NULL DEFAULT 'NONE',
    "resolution" "CsvImportResolution",
    "sourceRowJson" JSONB,
    "normalizedDataJson" JSONB,
    "matchedLeadId" UUID,
    "matchedContactId" UUID,
    "errorMessage" TEXT,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "CsvImportRow_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DealStageHistory_organizationId_dealId_movedAt_idx" ON "DealStageHistory"("organizationId", "dealId", "movedAt");

-- CreateIndex
CREATE INDEX "LeadOwnershipHistory_organizationId_leadId_createdAt_idx" ON "LeadOwnershipHistory"("organizationId", "leadId", "createdAt");

-- CreateIndex
CREATE INDEX "CsvImportRow_jobId_status_idx" ON "CsvImportRow"("jobId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CsvImportRow_jobId_rowNumber_key" ON "CsvImportRow"("jobId", "rowNumber");

-- CreateIndex
CREATE INDEX "Activity_organizationId_dealId_occurredAt_idx" ON "Activity"("organizationId", "dealId", "occurredAt");

-- CreateIndex
CREATE INDEX "Activity_organizationId_contactId_occurredAt_idx" ON "Activity"("organizationId", "contactId", "occurredAt");

-- CreateIndex
CREATE INDEX "Activity_organizationId_companyId_occurredAt_idx" ON "Activity"("organizationId", "companyId", "occurredAt");

-- CreateIndex
CREATE INDEX "Activity_organizationId_leadId_occurredAt_idx" ON "Activity"("organizationId", "leadId", "occurredAt");

-- CreateIndex
CREATE INDEX "Company_organizationId_deletedAt_normalizedName_idx" ON "Company"("organizationId", "deletedAt", "normalizedName");

-- CreateIndex
CREATE INDEX "Company_organizationId_deletedAt_domain_idx" ON "Company"("organizationId", "deletedAt", "domain");

-- CreateIndex
CREATE INDEX "Company_organizationId_lifecycleStatus_contractEndDate_idx" ON "Company"("organizationId", "lifecycleStatus", "contractEndDate");

-- CreateIndex
CREATE INDEX "Contact_organizationId_deletedAt_normalizedPhone_idx" ON "Contact"("organizationId", "deletedAt", "normalizedPhone");

-- CreateIndex
CREATE INDEX "Contact_organizationId_deletedAt_companyId_idx" ON "Contact"("organizationId", "deletedAt", "companyId");

-- CreateIndex
CREATE INDEX "Deal_organizationId_deletedAt_stageId_position_idx" ON "Deal"("organizationId", "deletedAt", "stageId", "position");

-- CreateIndex
CREATE INDEX "Deal_organizationId_deletedAt_ownerId_idx" ON "Deal"("organizationId", "deletedAt", "ownerId");

-- CreateIndex
CREATE INDEX "Deal_organizationId_deletedAt_isAtRisk_idx" ON "Deal"("organizationId", "deletedAt", "isAtRisk");

-- CreateIndex
CREATE INDEX "Deal_organizationId_closedAt_idx" ON "Deal"("organizationId", "closedAt");

-- CreateIndex
CREATE INDEX "Lead_organizationId_deletedAt_status_idx" ON "Lead"("organizationId", "deletedAt", "status");

-- CreateIndex
CREATE INDEX "Lead_organizationId_deletedAt_normalizedEmail_idx" ON "Lead"("organizationId", "deletedAt", "normalizedEmail");

-- CreateIndex
CREATE INDEX "Lead_organizationId_deletedAt_normalizedPhone_idx" ON "Lead"("organizationId", "deletedAt", "normalizedPhone");

-- CreateIndex
CREATE INDEX "Lead_organizationId_deletedAt_ownerId_idx" ON "Lead"("organizationId", "deletedAt", "ownerId");

-- AddForeignKey
ALTER TABLE "Company" ADD CONSTRAINT "Company_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contact" ADD CONSTRAINT "Contact_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_convertedById_fkey" FOREIGN KEY ("convertedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Lead" ADD CONSTRAINT "Lead_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_winLossReasonId_fkey" FOREIGN KEY ("winLossReasonId") REFERENCES "WinLossReason"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_sourceLeadId_fkey" FOREIGN KEY ("sourceLeadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_sourceDealId_fkey" FOREIGN KEY ("sourceDealId") REFERENCES "Deal"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealStageHistory" ADD CONSTRAINT "DealStageHistory_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealStageHistory" ADD CONSTRAINT "DealStageHistory_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealStageHistory" ADD CONSTRAINT "DealStageHistory_fromStageId_fkey" FOREIGN KEY ("fromStageId") REFERENCES "PipelineStage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealStageHistory" ADD CONSTRAINT "DealStageHistory_toStageId_fkey" FOREIGN KEY ("toStageId") REFERENCES "PipelineStage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealStageHistory" ADD CONSTRAINT "DealStageHistory_movedById_fkey" FOREIGN KEY ("movedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadOwnershipHistory" ADD CONSTRAINT "LeadOwnershipHistory_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadOwnershipHistory" ADD CONSTRAINT "LeadOwnershipHistory_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadOwnershipHistory" ADD CONSTRAINT "LeadOwnershipHistory_previousOwnerId_fkey" FOREIGN KEY ("previousOwnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadOwnershipHistory" ADD CONSTRAINT "LeadOwnershipHistory_newOwnerId_fkey" FOREIGN KEY ("newOwnerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeadOwnershipHistory" ADD CONSTRAINT "LeadOwnershipHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsvImportJob" ADD CONSTRAINT "CsvImportJob_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsvImportJob" ADD CONSTRAINT "CsvImportJob_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CsvImportRow" ADD CONSTRAINT "CsvImportRow_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "CsvImportJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Active Contact phone uniqueness; Prisma cannot represent partial indexes.
CREATE UNIQUE INDEX IF NOT EXISTS "Contact_organizationId_normalizedPhone_active_key"
  ON "Contact" ("organizationId", "normalizedPhone")
  WHERE "deletedAt" IS NULL AND "normalizedPhone" IS NOT NULL;
