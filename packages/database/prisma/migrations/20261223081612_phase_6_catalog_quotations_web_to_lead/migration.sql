-- CreateEnum
CREATE TYPE "QuotationStatus" AS ENUM ('DRAFT', 'SENT', 'VIEWED', 'ACCEPTED', 'REJECTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "DuplicatePolicy" AS ENUM ('ATTACH_NOTE_AND_NOTIFY', 'CREATE_NEW_LEAD');

-- CreateTable
CREATE TABLE "CatalogItem" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "sku" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" TEXT,
    "category" VARCHAR(100),
    "unit" VARCHAR(40) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "defaultTaxRate" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "maxDiscountPercent" DECIMAL(5,2) NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "deletedAt" TIMESTAMPTZ(6),
    "deletedById" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "CatalogItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quotation" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "quoteGroupId" UUID NOT NULL,
    "quoteNumber" VARCHAR(32) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "publicShareToken" VARCHAR(64),
    "dealId" UUID NOT NULL,
    "contactId" UUID,
    "companyId" UUID,
    "createdById" UUID NOT NULL,
    "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "currency" VARCHAR(3) NOT NULL,
    "exchangeRateToBase" DECIMAL(14,6) NOT NULL DEFAULT 1,
    "subtotal" DECIMAL(14,2) NOT NULL,
    "discountTotal" DECIMAL(14,2) NOT NULL,
    "taxTotal" DECIMAL(14,2) NOT NULL,
    "grandTotal" DECIMAL(14,2) NOT NULL,
    "grandTotalBase" DECIMAL(14,2) NOT NULL,
    "validUntil" DATE,
    "paymentTerms" TEXT,
    "notes" TEXT,
    "syncDealAmount" BOOLEAN NOT NULL DEFAULT false,
    "deletedAt" TIMESTAMPTZ(6),
    "deletedById" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QuotationLineItem" (
    "id" UUID NOT NULL,
    "quotationId" UUID NOT NULL,
    "catalogItemId" UUID,
    "sortOrder" INTEGER NOT NULL,
    "skuSnapshot" VARCHAR(64),
    "nameSnapshot" VARCHAR(160) NOT NULL,
    "descriptionSnapshot" TEXT,
    "unitSnapshot" VARCHAR(40) NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitPrice" DECIMAL(14,2) NOT NULL,
    "discountPercent" DECIMAL(5,2) NOT NULL,
    "taxRate" DECIMAL(5,2) NOT NULL,
    "lineSubtotal" DECIMAL(14,2) NOT NULL,
    "lineDiscount" DECIMAL(14,2) NOT NULL,
    "lineTax" DECIMAL(14,2) NOT NULL,
    "lineTotal" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "QuotationLineItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebLeadForm" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "publicKey" VARCHAR(48) NOT NULL,
    "webhookSecretEncrypted" TEXT NOT NULL,
    "webhookSecretIv" VARCHAR(32) NOT NULL,
    "webhookSecretAuthTag" VARCHAR(32) NOT NULL,
    "webhookSecretPreview" VARCHAR(24) NOT NULL,
    "fieldsSchemaJson" JSONB NOT NULL,
    "stylingJson" JSONB NOT NULL,
    "allowedOriginsJson" JSONB NOT NULL,
    "defaultSource" "LeadSource" NOT NULL DEFAULT 'WEBSITE',
    "routingRuleId" UUID,
    "autoAssign" BOOLEAN NOT NULL DEFAULT true,
    "duplicatePolicy" "DuplicatePolicy" NOT NULL DEFAULT 'ATTACH_NOTE_AND_NOTIFY',
    "honeypotFieldName" VARCHAR(64) NOT NULL DEFAULT 'website_url',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "WebLeadForm_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CatalogItem_organizationId_deletedAt_isActive_idx" ON "CatalogItem"("organizationId", "deletedAt", "isActive");

-- CreateIndex
CREATE INDEX "CatalogItem_organizationId_deletedAt_category_idx" ON "CatalogItem"("organizationId", "deletedAt", "category");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_publicShareToken_key" ON "Quotation"("publicShareToken");

-- CreateIndex
CREATE INDEX "Quotation_organizationId_deletedAt_dealId_idx" ON "Quotation"("organizationId", "deletedAt", "dealId");

-- CreateIndex
CREATE INDEX "Quotation_organizationId_quoteGroupId_idx" ON "Quotation"("organizationId", "quoteGroupId");

-- CreateIndex
CREATE UNIQUE INDEX "Quotation_organizationId_quoteNumber_version_key" ON "Quotation"("organizationId", "quoteNumber", "version");

-- CreateIndex
CREATE INDEX "QuotationLineItem_quotationId_sortOrder_idx" ON "QuotationLineItem"("quotationId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "WebLeadForm_publicKey_key" ON "WebLeadForm"("publicKey");

-- CreateIndex
CREATE INDEX "WebLeadForm_organizationId_isActive_idx" ON "WebLeadForm"("organizationId", "isActive");

-- AddForeignKey
ALTER TABLE "CatalogItem" ADD CONSTRAINT "CatalogItem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogItem" ADD CONSTRAINT "CatalogItem_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_deletedById_fkey" FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationLineItem" ADD CONSTRAINT "QuotationLineItem_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuotationLineItem" ADD CONSTRAINT "QuotationLineItem_catalogItemId_fkey" FOREIGN KEY ("catalogItemId") REFERENCES "CatalogItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebLeadForm" ADD CONSTRAINT "WebLeadForm_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebLeadForm" ADD CONSTRAINT "WebLeadForm_routingRuleId_fkey" FOREIGN KEY ("routingRuleId") REFERENCES "RoutingRule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebLeadForm" ADD CONSTRAINT "WebLeadForm_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Partial unique index: SKU must be unique per organization among non-deleted catalog items
CREATE UNIQUE INDEX "CatalogItem_organizationId_sku_active_key"
  ON "CatalogItem"("organizationId", "sku")
  WHERE "deletedAt" IS NULL;
