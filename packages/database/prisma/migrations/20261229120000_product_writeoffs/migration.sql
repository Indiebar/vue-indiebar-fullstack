CREATE TYPE "ProductWriteoffReason" AS ENUM (
  'EXPIRATION', 'SPOILAGE', 'SPILLAGE', 'DAMAGE', 'PREPARATION_ERROR', 'GUEST_RETURN',
  'RECIPE_DEVELOPMENT', 'TASTING', 'STAFF_TRAINING', 'COMPLIMENTARY', 'INTERNAL_USE',
  'INVENTORY_SHORTAGE', 'OTHER'
);

CREATE TABLE "product_writeoffs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "companyId" UUID NOT NULL,
  "venueId" UUID NOT NULL,
  "actorId" UUID NOT NULL,
  "productId" UUID,
  "productName" TEXT NOT NULL,
  "productType" "ProductType" NOT NULL,
  "categoryName" TEXT,
  "quantity" DECIMAL(12,3) NOT NULL,
  "unitId" UUID NOT NULL,
  "unitLabel" TEXT NOT NULL,
  "reason" "ProductWriteoffReason" NOT NULL,
  "comment" TEXT,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "product_writeoffs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "product_writeoffs_quantity_positive" CHECK ("quantity" > 0),
  CONSTRAINT "product_writeoffs_company_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "product_writeoffs_venue_fkey" FOREIGN KEY ("venueId") REFERENCES "venues"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "product_writeoffs_actor_fkey" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "product_writeoffs_product_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "product_writeoffs_unit_fkey" FOREIGN KEY ("unitId") REFERENCES "units"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "product_writeoffs_venue_created_idx" ON "product_writeoffs"("venueId", "createdAt");
CREATE INDEX "product_writeoffs_venue_actor_created_idx" ON "product_writeoffs"("venueId", "actorId", "createdAt");
CREATE INDEX "product_writeoffs_venue_reason_created_idx" ON "product_writeoffs"("venueId", "reason", "createdAt");
CREATE INDEX "product_writeoffs_product_id_idx" ON "product_writeoffs"("productId");
