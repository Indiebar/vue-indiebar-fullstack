ALTER TABLE "cocktail_garnishes" DROP CONSTRAINT "cocktail_garnishes_garnish_fkey";
ALTER TABLE "cocktail_garnishes" DROP COLUMN "garnishVenueId", ADD COLUMN "servingForm" TEXT;
ALTER TABLE "cocktail_garnishes" ADD CONSTRAINT "cocktail_garnishes_garnish_fkey" FOREIGN KEY ("garnishId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
