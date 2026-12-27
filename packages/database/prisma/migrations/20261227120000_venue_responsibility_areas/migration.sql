CREATE TABLE "venue_responsibility_areas" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "venueId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "nameNormalized" TEXT NOT NULL,
    "isBuiltIn" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venue_responsibility_areas_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "venue_responsibility_areas_id_venue_key" UNIQUE ("id", "venueId"),
    CONSTRAINT "venue_responsibility_areas_venue_name_key" UNIQUE ("venueId", "nameNormalized"),
    CONSTRAINT "venue_responsibility_areas_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "venue_responsibility_assignments" (
    "venueId" UUID NOT NULL,
    "venueMembershipId" UUID NOT NULL,
    "responsibilityAreaId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venue_responsibility_assignments_pkey" PRIMARY KEY ("venueMembershipId", "responsibilityAreaId"),
    CONSTRAINT "venue_responsibility_assignments_membership_venue_fkey" FOREIGN KEY ("venueMembershipId", "venueId") REFERENCES "venue_memberships"("id", "venueId") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "venue_responsibility_assignments_area_venue_fkey" FOREIGN KEY ("responsibilityAreaId", "venueId") REFERENCES "venue_responsibility_areas"("id", "venueId") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "venue_responsibility_areas_venue_builtin_name_idx" ON "venue_responsibility_areas"("venueId", "isBuiltIn", "name");
CREATE INDEX "venue_responsibility_assignments_venue_area_idx" ON "venue_responsibility_assignments"("venueId", "responsibilityAreaId");

INSERT INTO "venue_responsibility_areas" ("venueId", "name", "nameNormalized", "isBuiltIn")
SELECT venue."id", area."name", lower(replace(area."name", 'ё', 'е')), true
FROM "venues" AS venue
CROSS JOIN (VALUES
    ('Оборудование'),
    ('Заготовки'),
    ('Поставки и склад'),
    ('Инвентаризация'),
    ('Чистота и санитария'),
    ('Обучение'),
    ('Техкарты и меню')
) AS area("name");
