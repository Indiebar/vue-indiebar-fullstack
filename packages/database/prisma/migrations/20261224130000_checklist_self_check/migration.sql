CREATE EXTENSION IF NOT EXISTS "pgcrypto";

ALTER TABLE "venue_checklists" ADD COLUMN "stepsJson" JSONB;

UPDATE "venue_checklists"
SET "stepsJson" = (
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object('id', gen_random_uuid()::text, 'text', step)
    ORDER BY ordinal
  ), '[]'::jsonb)
  FROM unnest("steps") WITH ORDINALITY AS item(step, ordinal)
);

ALTER TABLE "venue_checklists" DROP COLUMN "steps";
ALTER TABLE "venue_checklists" RENAME COLUMN "stepsJson" TO "steps";

CREATE TABLE "venue_checklist_progress" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "checklistId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "completedStepIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "venue_checklist_progress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "venue_checklist_progress_checklist_user_key"
ON "venue_checklist_progress"("checklistId", "userId");

ALTER TABLE "venue_checklist_progress"
ADD CONSTRAINT "venue_checklist_progress_checklistId_fkey"
FOREIGN KEY ("checklistId") REFERENCES "venue_checklists"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "venue_checklist_progress"
ADD CONSTRAINT "venue_checklist_progress_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
