-- CreateTable
CREATE TABLE "ActivityMention" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "activityId" UUID NOT NULL,
    "mentionedUserId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityMention_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ActivityMention_organizationId_mentionedUserId_createdAt_idx" ON "ActivityMention"("organizationId", "mentionedUserId", "createdAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "ActivityMention_activityId_mentionedUserId_key" ON "ActivityMention"("activityId", "mentionedUserId");

-- CreateIndex
CREATE INDEX "Deal_organizationId_deletedAt_status_closedAt_idx" ON "Deal"("organizationId", "deletedAt", "status", "closedAt");

-- CreateIndex
CREATE INDEX "Deal_organizationId_deletedAt_createdAt_idx" ON "Deal"("organizationId", "deletedAt", "createdAt");

-- CreateIndex
CREATE INDEX "DealStageHistory_organizationId_toStageId_movedAt_idx" ON "DealStageHistory"("organizationId", "toStageId", "movedAt");

-- CreateIndex
CREATE INDEX "Lead_organizationId_deletedAt_source_createdAt_idx" ON "Lead"("organizationId", "deletedAt", "source", "createdAt");

-- AddForeignKey
ALTER TABLE "ActivityMention" ADD CONSTRAINT "ActivityMention_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityMention" ADD CONSTRAINT "ActivityMention_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityMention" ADD CONSTRAINT "ActivityMention_mentionedUserId_fkey" FOREIGN KEY ("mentionedUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
