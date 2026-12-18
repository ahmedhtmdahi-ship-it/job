-- CreateTable
CREATE TABLE "FieldProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "checked" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FieldProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FieldProgress_userId_fieldId_key" ON "FieldProgress"("userId", "fieldId");

-- AddForeignKey
ALTER TABLE "FieldProgress" ADD CONSTRAINT "FieldProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

