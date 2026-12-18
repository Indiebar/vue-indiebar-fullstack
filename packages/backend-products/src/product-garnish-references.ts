import { ConflictException } from "@nestjs/common";
import { Prisma } from "@indiebar/database";
import type { PrismaClient } from "@indiebar/database";

type GarnishWithUnit = Prisma.CocktailGarnishGetPayload<{ include: { unit: true } }>;

function combinedAmount(row: GarnishWithUnit, existing: GarnishWithUnit): Prisma.Decimal {
  const factors: Record<string, number> = { g: 1, kg: 1000, ml: 1, l: 1000 };
  const sameUnit = row.unitId === existing.unitId;
  const convertible =
    row.unit.venueId === null &&
    existing.unit.venueId === null &&
    row.unit.kind === existing.unit.kind &&
    (row.unit.kind === "MASS" || row.unit.kind === "VOLUME") &&
    factors[row.unit.code] !== undefined &&
    factors[existing.unit.code] !== undefined;
  if (!sameUnit && !convertible)
    throw new ConflictException("Гарниры в одном коктейле имеют несовместимые единицы расхода");
  const amount = existing.amount.plus(
    sameUnit
      ? row.amount
      : row.amount.mul(factors[row.unit.code]!).div(factors[existing.unit.code]!),
  );
  if (amount.decimalPlaces() > 3 || amount.greaterThan("999999999.999"))
    throw new ConflictException(
      "Суммарный расход гарнира превышает допустимую точность или диапазон",
    );
  return amount;
}

export async function hasGarnishMoveConflict(
  database: PrismaClient | Prisma.TransactionClient,
  fromId: string,
  toId: string,
): Promise<boolean> {
  const rows = await database.cocktailGarnish.findMany({
    where: { garnishId: fromId },
    include: { unit: true },
  });
  for (const row of rows) {
    const existing = await database.cocktailGarnish.findUnique({
      where: { cocktailId_garnishId: { cocktailId: row.cocktailId, garnishId: toId } },
      include: { unit: true },
    });
    if (!existing) continue;
    try {
      combinedAmount(row, existing);
    } catch (error) {
      if (error instanceof ConflictException) return true;
      throw error;
    }
  }
  return false;
}

export async function moveGarnishReferences(
  transaction: Prisma.TransactionClient,
  fromId: string,
  toId: string,
  venueId?: string,
): Promise<number> {
  await transaction.$queryRaw`
    SELECT id FROM cocktail_garnishes
    WHERE "garnishId" IN (${fromId}::uuid, ${toId}::uuid)
      AND (${venueId ?? null}::uuid IS NULL OR "cocktailVenueId" = ${venueId ?? null}::uuid)
    ORDER BY "cocktailId", id FOR UPDATE
  `;
  const rows = await transaction.cocktailGarnish.findMany({
    where: { garnishId: fromId, ...(venueId ? { cocktailVenueId: venueId } : {}) },
    include: { unit: true },
  });
  for (const row of rows) {
    const existing = await transaction.cocktailGarnish.findUnique({
      where: { cocktailId_garnishId: { cocktailId: row.cocktailId, garnishId: toId } },
      include: { unit: true },
    });
    if (!existing) {
      await transaction.cocktailGarnish.update({
        where: { id: row.id },
        data: { garnishId: toId },
      });
      continue;
    }
    const amount = combinedAmount(row, existing);
    await transaction.cocktailGarnish.delete({ where: { id: row.id } });
    await transaction.cocktailGarnish.update({ where: { id: existing.id }, data: { amount } });
  }
  return rows.length;
}
