BEGIN;

CREATE TEMP TABLE garnish_form_comments ON COMMIT DROP AS
SELECT cg."cocktailId", string_agg(p."name" || ' — ' || btrim(cg."servingForm"), ', ' ORDER BY cg."position") AS note
FROM "cocktail_garnishes" cg
JOIN "products" p ON p."id" = cg."garnishId"
WHERE nullif(btrim(cg."servingForm"), '') IS NOT NULL
GROUP BY cg."cocktailId";

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "products" p
    JOIN garnish_form_comments f ON f."cocktailId" = p."id"
    WHERE length(concat_ws(E'\n', nullif(p."comment", ''), 'Оформление: ' || f.note)) > 2000
  ) THEN
    RAISE EXCEPTION 'Комментарии с формой подачи превышают 2000 символов';
  END IF;
END;
$$;

UPDATE "products" p
SET "comment" = concat_ws(E'\n', nullif(p."comment", ''), 'Оформление: ' || f.note)
FROM garnish_form_comments f
WHERE p."id" = f."cocktailId";

ALTER TABLE "cocktail_garnishes" DROP COLUMN "servingForm";
DROP TABLE garnish_form_comments;

COMMIT;
