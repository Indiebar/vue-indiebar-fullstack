CREATE TABLE "attendance_intervals" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "venueMembershipId" UUID NOT NULL,
  "workDate" DATE NOT NULL,
  "startedAt" TIMESTAMPTZ(6) NOT NULL,
  "endedAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "attendance_intervals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "attendance_intervals_membership_fkey" FOREIGN KEY ("venueMembershipId") REFERENCES "venue_memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "attendance_intervals_time_check" CHECK ("endedAt" IS NULL OR "endedAt" >= "startedAt")
);

CREATE INDEX "attendance_intervals_membership_date_idx" ON "attendance_intervals"("venueMembershipId", "workDate");
CREATE INDEX "attendance_intervals_membership_started_idx" ON "attendance_intervals"("venueMembershipId", "startedAt" DESC);
