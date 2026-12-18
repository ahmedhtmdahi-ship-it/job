-- CreateTable
CREATE TABLE "InstitutionAuditLog" (
    "id" TEXT NOT NULL,
    "institutionId" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "suppressed" BOOLEAN NOT NULL,
    "countedLearners" INTEGER NOT NULL,
    "namesShown" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InstitutionAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InstitutionAuditLog_institutionId_createdAt_idx" ON "InstitutionAuditLog"("institutionId", "createdAt");

-- AddForeignKey
ALTER TABLE "InstitutionAuditLog" ADD CONSTRAINT "InstitutionAuditLog_institutionId_fkey" FOREIGN KEY ("institutionId") REFERENCES "Institution"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "InstitutionAuditLog" ADD CONSTRAINT "InstitutionAuditLog_action_known" CHECK ("action" IN ('view_report','export_csv'));
-- A suppressed report must never have shown names.
ALTER TABLE "InstitutionAuditLog" ADD CONSTRAINT "InstitutionAuditLog_no_names_when_suppressed" CHECK (NOT "suppressed" OR "namesShown" = 0);
