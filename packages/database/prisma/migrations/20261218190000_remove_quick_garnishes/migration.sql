BEGIN;

DROP TABLE "cocktail_quick_garnishes";
DELETE FROM "reference_values" WHERE "type" = 'GARNISH' AND "venueId" IS NOT NULL;
ALTER TABLE "reference_values" DROP CONSTRAINT "reference_values_garnish_local_check";

ALTER TYPE "ReferenceValueType" RENAME TO "ReferenceValueType_old";
CREATE TYPE "ReferenceValueType" AS ENUM ('GLASS', 'ICE', 'PREPARATION_METHOD', 'COCKTAIL_CATEGORY');
ALTER TABLE "reference_values" ALTER COLUMN "type" TYPE "ReferenceValueType"
  USING ("type"::text::"ReferenceValueType");
DROP TYPE "ReferenceValueType_old";

COMMIT;
