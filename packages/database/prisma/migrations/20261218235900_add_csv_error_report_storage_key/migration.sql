-- Add optional storage key for persisted lead import error reports.
ALTER TABLE "CsvImportJob"
ADD COLUMN "errorReportStorageKey" VARCHAR(512);
