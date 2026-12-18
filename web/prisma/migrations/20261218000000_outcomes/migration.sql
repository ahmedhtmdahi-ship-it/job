-- CreateTable
CREATE TABLE "Outcome" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "proposalId" TEXT NOT NULL,
    "respondedAt" TIMESTAMP(3),
    "interviewedAt" TIMESTAMP(3),
    "hiredAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "paidAmount" DOUBLE PRECISION,
    "paidCurrency" TEXT,
    "verificationMethod" TEXT,
    "verificationNote" TEXT NOT NULL DEFAULT '',
    "version" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Outcome_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Outcome_proposalId_key" ON "Outcome"("proposalId");

-- CreateIndex
CREATE INDEX "Outcome_userId_paidAt_idx" ON "Outcome"("userId", "paidAt");

-- AddForeignKey
ALTER TABLE "Outcome" ADD CONSTRAINT "Outcome_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Outcome" ADD CONSTRAINT "Outcome_proposalId_fkey" FOREIGN KEY ("proposalId") REFERENCES "Proposal"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- M4 truth rules at the database level (the app checks the same rules first)
ALTER TABLE "Outcome" ADD CONSTRAINT "Outcome_paid_needs_amount_and_proof" CHECK (
  "paidAt" IS NULL OR ("paidAmount" IS NOT NULL AND "paidAmount" > 0 AND "paidCurrency" IS NOT NULL AND "verificationMethod" IS NOT NULL)
);
ALTER TABLE "Outcome" ADD CONSTRAINT "Outcome_verification_method_known" CHECK (
  "verificationMethod" IS NULL OR "verificationMethod" IN ('receipt','client_message','platform_record','employer_attestation')
);
ALTER TABLE "Outcome" ADD CONSTRAINT "Outcome_stage_dates_in_order" CHECK (
  ("respondedAt" IS NULL OR "interviewedAt" IS NULL OR "respondedAt" <= "interviewedAt") AND
  ("interviewedAt" IS NULL OR "hiredAt" IS NULL OR "interviewedAt" <= "hiredAt") AND
  ("hiredAt" IS NULL OR "paidAt" IS NULL OR "hiredAt" <= "paidAt") AND
  ("respondedAt" IS NULL OR "paidAt" IS NULL OR "respondedAt" <= "paidAt")
);
