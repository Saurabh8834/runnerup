-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "MediaStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable SiteMedia
ALTER TABLE "SiteMedia"
  ADD COLUMN IF NOT EXISTS "userId" TEXT,
  ADD COLUMN IF NOT EXISTS "eventId" TEXT,
  ADD COLUMN IF NOT EXISTS "registrationId" TEXT,
  ADD COLUMN IF NOT EXISTS "status" "MediaStatus" NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN IF NOT EXISTS "reviewNote" TEXT,
  ADD COLUMN IF NOT EXISTS "isVerifiedFinisher" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "consentGranted" BOOLEAN NOT NULL DEFAULT false;

-- Backfill status for existing runner-submitted rows
UPDATE "SiteMedia"
SET "status" = CASE
  WHEN "published" = true THEN 'APPROVED'::"MediaStatus"
  WHEN "submittedBy" IS NOT NULL AND "meta" IS NOT NULL AND "meta" <> '' THEN 'REJECTED'::"MediaStatus"
  WHEN "submittedBy" IS NOT NULL THEN 'PENDING'::"MediaStatus"
  ELSE 'APPROVED'::"MediaStatus"
END;

-- Copy legacy rejection reasons out of meta into reviewNote
UPDATE "SiteMedia"
SET "reviewNote" = "meta"
WHERE "status" = 'REJECTED'::"MediaStatus" AND "reviewNote" IS NULL AND "meta" IS NOT NULL;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "SiteMedia_status_published_idx" ON "SiteMedia"("status", "published");
CREATE INDEX IF NOT EXISTS "SiteMedia_userId_idx" ON "SiteMedia"("userId");
CREATE INDEX IF NOT EXISTS "SiteMedia_eventId_idx" ON "SiteMedia"("eventId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "SiteMedia" ADD CONSTRAINT "SiteMedia_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SiteMedia" ADD CONSTRAINT "SiteMedia_eventId_fkey"
    FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SiteMedia" ADD CONSTRAINT "SiteMedia_registrationId_fkey"
    FOREIGN KEY ("registrationId") REFERENCES "Registration"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
