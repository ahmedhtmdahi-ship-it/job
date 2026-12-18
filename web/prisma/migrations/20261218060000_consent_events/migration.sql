-- CreateTable
CREATE TABLE "ConsentEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cohortId" TEXT NOT NULL,
    "enrollmentId" TEXT,
    "kind" TEXT NOT NULL,
    "value" BOOLEAN NOT NULL,
    "method" TEXT NOT NULL,
    "formVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ConsentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ConsentEvent_userId_createdAt_idx" ON "ConsentEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ConsentEvent_cohortId_idx" ON "ConsentEvent"("cohortId");

-- AddForeignKey
ALTER TABLE "ConsentEvent" ADD CONSTRAINT "ConsentEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE "ConsentEvent" ADD CONSTRAINT "ConsentEvent_kind_known" CHECK ("kind" IN ('counted','nameSharing'));
ALTER TABLE "ConsentEvent" ADD CONSTRAINT "ConsentEvent_method_known" CHECK ("method" IN ('join','update','leave','delete_data'));

-- Append-only: rows can never be changed. (Deletes happen only through the User cascade on account deletion.)
CREATE FUNCTION "ConsentEvent_no_update"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'ConsentEvent is append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "ConsentEvent_append_only" BEFORE UPDATE ON "ConsentEvent" FOR EACH ROW EXECUTE FUNCTION "ConsentEvent_no_update"();
