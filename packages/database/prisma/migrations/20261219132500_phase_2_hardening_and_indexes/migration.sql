-- Phase 2 hardening forward migration:
-- 1. Drop erroneous partial UNIQUE indexes (only Contact(organizationId, normalizedEmail) stays unique).
-- 2. Add non-unique Company(organizationId, deletedAt, normalizedPhone) index.
-- 3. Align Deal.expectedCloseDate to DATE and remove hardcoded 'USD' default on Deal.currency.
-- 4. Add remaining §6.1 columns on DealStageHistory, LeadOwnershipHistory, and CsvImportJob.
-- 5. Backfill Lead.fullName, Contact.fullName, and Company.normalizedName where null.

DROP INDEX IF EXISTS "Lead_organizationId_normalizedEmail_active_key";
DROP INDEX IF EXISTS "Lead_organizationId_normalizedPhone_active_key";
DROP INDEX IF EXISTS "Company_organizationId_normalizedPhone_active_key";
DROP INDEX IF EXISTS "Deal_organizationId_title_active_key";
DROP INDEX IF EXISTS "Contact_organizationId_normalizedPhone_active_key";

-- AlterTable
ALTER TABLE "Deal"
  ALTER COLUMN "currency" DROP DEFAULT,
  ALTER COLUMN "expectedCloseDate" SET DATA TYPE DATE USING "expectedCloseDate"::date;

-- AlterTable
ALTER TABLE "DealStageHistory"
  ADD COLUMN "durationInPreviousStageSeconds" INTEGER,
  ADD COLUMN "note" TEXT;

-- AlterTable
ALTER TABLE "LeadOwnershipHistory"
  ADD COLUMN "reason" TEXT;

-- AlterTable
ALTER TABLE "CsvImportJob"
  ADD COLUMN "expiresAt" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Company_organizationId_deletedAt_normalizedPhone_idx"
  ON "Company"("organizationId", "deletedAt", "normalizedPhone");

-- Backfill derived display/search columns
UPDATE "Lead"
SET "fullName" = BTRIM(CONCAT("firstName", ' ', "lastName"))
WHERE "fullName" IS NULL;

UPDATE "Contact"
SET "fullName" = BTRIM(CONCAT("firstName", ' ', "lastName"))
WHERE "fullName" IS NULL;

UPDATE "Company"
SET "normalizedName" = LOWER(BTRIM("name"))
WHERE "normalizedName" IS NULL;
