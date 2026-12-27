-- CreateEnum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ReportStatus') THEN
    CREATE TYPE "ReportStatus" AS ENUM ('READY', 'FAILED');
  END IF;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "ApprovedReport" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "briefId" TEXT NOT NULL,
    "reportVersion" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'READY',
    "pdfData" BYTEA,
    "riskScore" INTEGER NOT NULL DEFAULT 0,
    "riskLevel" TEXT NOT NULL DEFAULT 'VERY_LOW',
    "completenessScore" INTEGER NOT NULL DEFAULT 0,
    "errorMessage" TEXT,
    "generatedAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ApprovedReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ApprovedReport_briefId_key" ON "ApprovedReport"("briefId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "ApprovedReport_requestId_reportVersion_key" ON "ApprovedReport"("requestId", "reportVersion");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ApprovedReport_requestId_approvedAt_idx" ON "ApprovedReport"("requestId", "approvedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ApprovedReport_status_idx" ON "ApprovedReport"("status");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ApprovedReport_requestId_fkey'
  ) THEN
    ALTER TABLE "ApprovedReport"
      ADD CONSTRAINT "ApprovedReport_requestId_fkey"
      FOREIGN KEY ("requestId") REFERENCES "ProjectRequest"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ApprovedReport_briefId_fkey'
  ) THEN
    ALTER TABLE "ApprovedReport"
      ADD CONSTRAINT "ApprovedReport_briefId_fkey"
      FOREIGN KEY ("briefId") REFERENCES "Brief"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
