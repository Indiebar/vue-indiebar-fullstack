CREATE TABLE "product_process_cards" (
  "productId" UUID NOT NULL PRIMARY KEY,
  "draft" JSONB NOT NULL,
  "stale" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "product_process_cards_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "product_process_revisions" (
  "id" UUID NOT NULL PRIMARY KEY,
  "productId" UUID NOT NULL,
  "number" INTEGER NOT NULL,
  "content" JSONB NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" UUID NOT NULL,
  CONSTRAINT "product_process_revisions_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product_process_cards"("productId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "product_process_revisions_productId_number_key" ON "product_process_revisions"("productId", "number");
