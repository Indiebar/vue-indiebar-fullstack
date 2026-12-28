import type { Prisma } from "@indiebar/database";

export const DEFAULT_VENUE_RESPONSIBILITY_AREAS = [
  "Оборудование",
  "Полуфабрикаты",
  "Поставки и склад",
  "Инвентаризация",
  "Чистота и санитария",
  "Обучение",
  "Техкарты и меню",
] as const;

export function normalizeResponsibilityAreaName(name: string): string {
  return name.trim().replace(/\s+/gu, " ").toLocaleLowerCase("ru-RU").replaceAll("ё", "е");
}

export async function seedVenueResponsibilityAreas(
  transaction: Prisma.TransactionClient,
  venueId: string,
): Promise<void> {
  await transaction.venueResponsibilityArea.createMany({
    data: DEFAULT_VENUE_RESPONSIBILITY_AREAS.map((name) => ({
      venueId,
      name,
      nameNormalized: normalizeResponsibilityAreaName(name),
      isBuiltIn: true,
    })),
    skipDuplicates: true,
  });
}
