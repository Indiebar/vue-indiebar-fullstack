ALTER TABLE "cocktail_garnishes" ADD COLUMN "amount" DECIMAL(12,3) NOT NULL DEFAULT 1, ADD COLUMN "unitId" UUID;
ALTER TABLE "cocktail_quick_garnishes" ADD COLUMN "amount" DECIMAL(12,3) NOT NULL DEFAULT 1, ADD COLUMN "unitId" UUID;
UPDATE "cocktail_garnishes" SET "unitId" = (SELECT id FROM units WHERE code = 'pc' AND "venueId" IS NULL);
UPDATE "cocktail_quick_garnishes" SET "unitId" = (SELECT id FROM units WHERE code = 'pc' AND "venueId" IS NULL);
ALTER TABLE "cocktail_garnishes" ALTER COLUMN "unitId" SET NOT NULL, ADD CONSTRAINT "cocktail_garnishes_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES units(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cocktail_quick_garnishes" ALTER COLUMN "unitId" SET NOT NULL, ADD CONSTRAINT "cocktail_quick_garnishes_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES units(id) ON DELETE RESTRICT ON UPDATE CASCADE;
