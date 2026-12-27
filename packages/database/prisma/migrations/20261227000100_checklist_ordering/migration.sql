ALTER TABLE "venue_checklists"
ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;

WITH "ranked_checklists" AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "companyId", "venueId"
      ORDER BY "createdAt" DESC, "id" DESC
    )::INTEGER - 1 AS "position"
  FROM "venue_checklists"
)
UPDATE "venue_checklists" AS checklist
SET "position" = ranked_checklists."position"
FROM "ranked_checklists"
WHERE checklist."id" = ranked_checklists."id";

DROP INDEX "venue_checklists_workspace_created_idx";

CREATE INDEX "venue_checklists_workspace_position_idx"
ON "venue_checklists"("companyId", "venueId", "position");
