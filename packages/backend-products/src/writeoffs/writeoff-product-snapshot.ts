import { Prisma } from "@indiebar/database";

export async function snapshotProductWriteoffsBeforeDelete(
  transaction: Prisma.TransactionClient,
  productId: string,
) {
  const product = await transaction.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      type: true,
      ingredient: { select: { category: { select: { name: true } } } },
      preparation: { select: { category: { select: { name: true } } } },
      cocktailCategories: { select: { referenceValue: { select: { label: true } } } },
    },
  });
  if (!product) return;
  const cocktailCategories = product.cocktailCategories
    .map(({ referenceValue }) => referenceValue.label)
    .join(", ");
  const categoryName =
    product.ingredient?.category.name ??
    product.preparation?.category.name ??
    (cocktailCategories || null);
  await transaction.productWriteoff.updateMany({
    where: { productId },
    data: {
      productId: null,
      productName: product.name,
      productType: product.type,
      categoryName,
    },
  });
}
