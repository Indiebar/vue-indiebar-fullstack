ALTER TABLE "venue_announcements" ADD COLUMN "externalUrl" VARCHAR(2048);

CREATE TABLE "venue_announcement_acknowledgements" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "announcementId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "acknowledgedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "venue_announcement_acknowledgements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "venue_announcement_acknowledgements_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "venue_announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "venue_announcement_acknowledgements_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "venue_announcement_acknowledgements_announcement_user_key" ON "venue_announcement_acknowledgements"("announcementId", "userId");
CREATE INDEX "venue_announcement_acknowledgements_announcement_idx" ON "venue_announcement_acknowledgements"("announcementId");
