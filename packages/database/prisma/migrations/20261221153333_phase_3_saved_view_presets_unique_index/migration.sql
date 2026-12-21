-- Remove stale system presets whose filter keys are unsupported by list UIs
DELETE FROM "SavedView"
WHERE "isSystemPreset" = true
  AND "name" IN ('Active Customers', 'Recently Active Contacts');

-- Deduplicate any existing duplicate system presets before creating unique index
WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "organizationId", "entityType", "name"
      ORDER BY "createdAt" ASC, "id" ASC
    ) AS rn
  FROM "SavedView"
  WHERE "isSystemPreset" = true
)
DELETE FROM "SavedView"
WHERE "id" IN (SELECT "id" FROM ranked WHERE rn > 1);

-- Enforce unique system presets per organization, entityType, and name
CREATE UNIQUE INDEX IF NOT EXISTS "SavedView_organizationId_entityType_name_preset_key"
  ON "SavedView" ("organizationId", "entityType", "name")
  WHERE "isSystemPreset" = true;
