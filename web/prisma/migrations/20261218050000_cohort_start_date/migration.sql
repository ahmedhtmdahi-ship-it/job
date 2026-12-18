-- F1: windows count from the cohort start, so payments during a short pilot are counted.
ALTER TABLE "Cohort" ADD COLUMN "startDate" TIMESTAMP(3);
UPDATE "Cohort" SET "startDate" = "graduationDate" WHERE "startDate" IS NULL;
ALTER TABLE "Cohort" ALTER COLUMN "startDate" SET NOT NULL;
ALTER TABLE "Cohort" ALTER COLUMN "graduationDate" DROP NOT NULL;
ALTER TABLE "Cohort" ADD CONSTRAINT "Cohort_graduation_after_start" CHECK ("graduationDate" IS NULL OR "graduationDate" >= "startDate");
