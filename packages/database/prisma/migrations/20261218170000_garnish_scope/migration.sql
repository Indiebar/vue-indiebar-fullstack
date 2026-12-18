CREATE OR REPLACE FUNCTION enforce_cocktail_garnish_scope() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  cocktail_type "ProductType";
  garnish_type "ProductType";
  garnish_venue_id UUID;
BEGIN
  SELECT "type" INTO cocktail_type FROM "products"
    WHERE "id" = NEW."cocktailId" AND "venueId" = NEW."cocktailVenueId";
  SELECT "type", "venueId" INTO garnish_type, garnish_venue_id FROM "products"
    WHERE "id" = NEW."garnishId";
  IF cocktail_type IS DISTINCT FROM 'COCKTAIL'::"ProductType"
    OR garnish_type IS NULL
    OR (garnish_venue_id IS NULL AND garnish_type IS DISTINCT FROM 'INGREDIENT'::"ProductType")
    OR (garnish_venue_id IS NOT NULL AND (
      garnish_venue_id IS DISTINCT FROM NEW."cocktailVenueId"
      OR garnish_type NOT IN ('INGREDIENT', 'GARNISH')
    ))
  THEN
    RAISE EXCEPTION 'Invalid cocktail garnish type or scope';
  END IF;
  RETURN NEW;
END;
$$;
