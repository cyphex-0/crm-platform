-- CreateEnum
CREATE TYPE "AiSummaryEntityType" AS ENUM ('LEAD', 'CONTACT', 'DEAL');

-- CreateEnum
CREATE TYPE "AiFeature" AS ENUM ('EMAIL_DRAFT', 'INTERACTION_SUMMARY');

-- CreateEnum
CREATE TYPE "AiUsageStatus" AS ENUM ('SUCCEEDED', 'FAILED', 'RATE_LIMITED', 'CIRCUIT_OPEN');

-- CreateTable
CREATE TABLE "AISummaryCache" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "entityType" "AiSummaryEntityType" NOT NULL,
    "entityId" UUID NOT NULL,
    "sourceLastActivityAt" TIMESTAMPTZ(6) NOT NULL,
    "modelUsed" VARCHAR(120) NOT NULL,
    "summaryJson" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "AISummaryCache_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiUsageLog" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "feature" "AiFeature" NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "model" VARCHAR(120) NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "latencyMs" INTEGER NOT NULL,
    "status" "AiUsageStatus" NOT NULL,
    "errorCode" VARCHAR(64),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiUsageLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AISummaryCache_organizationId_entityType_entityId_key" ON "AISummaryCache"("organizationId", "entityType", "entityId");

-- CreateIndex
CREATE INDEX "AiUsageLog_organizationId_userId_createdAt_idx" ON "AiUsageLog"("organizationId", "userId", "createdAt" DESC);

-- AddForeignKey
ALTER TABLE "AISummaryCache" ADD CONSTRAINT "AISummaryCache_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiUsageLog" ADD CONSTRAINT "AiUsageLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiUsageLog" ADD CONSTRAINT "AiUsageLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
