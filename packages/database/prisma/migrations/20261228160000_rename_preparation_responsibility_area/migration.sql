BEGIN;

INSERT INTO "venue_responsibility_assignments" (
    "venueId",
    "venueMembershipId",
    "responsibilityAreaId",
    "createdAt"
)
SELECT assignment."venueId",
       assignment."venueMembershipId",
       custom."id",
       assignment."createdAt"
FROM "venue_responsibility_assignments" AS assignment
JOIN "venue_responsibility_areas" AS built_in
  ON built_in."id" = assignment."responsibilityAreaId"
 AND built_in."venueId" = assignment."venueId"
JOIN "venue_responsibility_areas" AS custom
  ON custom."venueId" = built_in."venueId"
 AND custom."nameNormalized" = 'полуфабрикаты'
 AND custom."isBuiltIn" = false
WHERE built_in."isBuiltIn" = true
  AND built_in."nameNormalized" = 'заготовки'
ON CONFLICT ("venueMembershipId", "responsibilityAreaId") DO NOTHING;

DELETE FROM "venue_responsibility_assignments" AS assignment
USING "venue_responsibility_areas" AS built_in,
      "venue_responsibility_areas" AS custom
WHERE assignment."responsibilityAreaId" = built_in."id"
  AND assignment."venueId" = built_in."venueId"
  AND custom."venueId" = built_in."venueId"
  AND custom."nameNormalized" = 'полуфабрикаты'
  AND custom."isBuiltIn" = false
  AND built_in."isBuiltIn" = true
  AND built_in."nameNormalized" = 'заготовки';

DELETE FROM "venue_responsibility_areas" AS built_in
WHERE built_in."isBuiltIn" = true
  AND built_in."nameNormalized" = 'заготовки'
  AND EXISTS (
      SELECT 1
      FROM "venue_responsibility_areas" AS custom
      WHERE custom."venueId" = built_in."venueId"
        AND custom."nameNormalized" = 'полуфабрикаты'
        AND custom."isBuiltIn" = false
  );

UPDATE "venue_responsibility_areas" AS built_in
SET "name" = 'Полуфабрикаты',
    "nameNormalized" = 'полуфабрикаты'
WHERE built_in."isBuiltIn" = true
  AND built_in."nameNormalized" = 'заготовки'
  AND NOT EXISTS (
      SELECT 1
      FROM "venue_responsibility_areas" AS custom
      WHERE custom."venueId" = built_in."venueId"
        AND custom."nameNormalized" = 'полуфабрикаты'
  );

COMMIT;
