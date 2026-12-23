import {
  linkLegacyProcessSources,
  removeOrphanProcessSources,
  removeProcessSources,
  updateProcessInputs,
} from "./process-sync.js";
import { convertProcessAmount } from "./product-process-units.js";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@indiebar/database";
import { ProductContextAccess } from "./product-context-access.js";
import { ProductsRepository } from "./products.repository.js";
import type { CreateProductContext } from "./product.dto.js";
import { normalizeProcessDraft, parseProcessDraft } from "./product-process-draft.js";

type Draft = import("./product.dto.js").ProductProcessDraft;

export const draftSchema = {
  safeParse(value: unknown): { success: true; data: Draft } | { success: false } {
    const data = parseProcessDraft(value);
    return data ? { success: true, data } : { success: false };
  },
};

function assertIngredientMasses(draft: Draft): void {
  if (
    !draft.ingredients?.length ||
    draft.ingredients.some(
      (row) =>
        !["г", "кг"].includes(row.unit) || !["г", "кг"].includes(row.netUnit) || row.netNeedsReview,
    )
  ) {
    throw new BadRequestException("Укажите брутто и нетто каждого исходного продукта в г или кг");
  }
}

function needsProcessReview(draft: Draft): boolean {
  const ingredients = draft.ingredients;
  if (!ingredients) return false;
  const ids = new Set(ingredients.map((row) => row.id));
  return (
    ingredients.some((row) => !row.amount || !row.netAmount || row.netNeedsReview) ||
    draft.operations.some((operation) =>
      operation.inputs.some(
        (input) =>
          input.needsReview || (input.source?.kind === "ingredient" && !ids.has(input.source.id)),
      ),
    )
  );
}

export async function assertStationOutput(
  tx: Prisma.TransactionClient,
  productId: string,
  output?: { amount: number; unitId: string },
) {
  const card = await tx.productProcessCard.findUnique({
    where: { productId },
    select: { draft: true },
  });
  if (!card) return;
  const expected = (card.draft as unknown as Draft).output;
  const unit = output
    ? await tx.unit.findFirst({
        where: { id: output.unitId, venueId: null },
        select: { label: true },
      })
    : null;
  if (
    Boolean(expected) !== Boolean(output) ||
    (expected &&
      (!unit || expected.unit !== unit.label || Number(expected.amount) !== output?.amount))
  )
    throw new BadRequestException("Итоговый выход изменяется в технологической карте");
}

// Сохраняет операции и переносит исходный состав обычной карточки в текущую карту.
export async function syncProcessStation(
  tx: Prisma.TransactionClient,
  productId: string,
  previousStation: Array<{ id: string; amount: unknown; unitId: string }>,
) {
  const card = await tx.productProcessCard.findUnique({ where: { productId } });
  if (!card) return;
  const product = await tx.product.findUniqueOrThrow({
    where: { id: productId },
    select: {
      parentComponents: {
        orderBy: { position: "asc" },
        select: {
          componentProductId: true,
          amount: true,
          unit: { select: { id: true, label: true } },
          products_product_components_componentProductIdToproducts: { select: { name: true } },
        },
      },
      cocktailGarnishes: {
        orderBy: { position: "asc" },
        select: {
          garnishId: true,
          amount: true,
          unit: { select: { id: true, label: true } },
          garnish: { select: { name: true } },
        },
      },
    },
  });
  const rows = [
    ...product.parentComponents.map((row) => ({
      id: row.componentProductId,
      name: row.products_product_components_componentProductIdToproducts.name,
      amount: String(row.amount),
      unit: row.unit.label,
    })),
    ...product.cocktailGarnishes.map((row) => ({
      id: row.garnishId,
      name: row.garnish.name,
      amount: String(row.amount),
      unit: row.unit.label,
    })),
  ];
  // Старые карты могут хранить строки операций как текст. Нормализуем их до обхода связей.
  const draft = normalizeProcessDraft(card.draft) as Draft;
  if (!draft || !Array.isArray(draft.operations))
    throw new BadRequestException("Не удалось прочитать технологическую карту");
  for (const operation of draft.operations) {
    operation.inputs ??= [];
    operation.outputs ??= [];
    operation.waste ??= [];
  }
  // В старых картах входы были текстом и не имели ссылки на исходный продукт.
  // Восстанавливаем только однозначные совпадения названий.
  const oldProducts = await tx.product.findMany({
    where: { id: { in: previousStation.map((row) => row.id) } },
    select: { id: true, name: true },
  });
  const sources: Array<{ kind: "ingredient" | "output"; id: string; name: string }> =
    oldProducts.map((row) => ({ kind: "ingredient", ...row }));
  const normalizeName = (name: string) => name.trim().toLocaleLowerCase("ru").replace(/\s+/g, " ");
  for (const operation of draft.operations) {
    for (const input of operation.inputs) {
      if (input.source || !input.id.startsWith("legacy-")) continue;
      const matches = sources.filter(
        (source) => normalizeName(source.name) === normalizeName(input.name),
      );
      if (matches.length === 1) input.source = { kind: matches[0]!.kind, id: matches[0]!.id };
    }
    sources.push(
      ...operation.outputs.map((row) => ({ kind: "output" as const, id: row.id, name: row.name })),
    );
  }

  if (draft.output) {
    const unit = await tx.unit.findFirst({
      where: { label: draft.output.unit, venueId: null },
      select: { id: true },
    });
    if (unit)
      await tx.product.update({
        where: { id: productId },
        data: { outputAmount: Number(draft.output.amount), outputUnitId: unit.id },
      });
  } else {
    await tx.product.update({
      where: { id: productId },
      data: { outputAmount: null, outputUnitId: null },
    });
  }

  const ingredients = rows.map((row) => {
    const legacy = draft.classicDetails?.ingredients?.find((item) => item.id === row.id);
    const previous =
      draft.ingredients?.find((item) => item.id === row.id) ??
      (legacy?.netGrams
        ? {
            id: row.id,
            name: row.name,
            amount: legacy.grossGrams ?? "",
            unit: "г",
            netAmount: legacy.netGrams,
            netUnit: "г",
          }
        : undefined);
    const mass = ["г", "кг"].includes(row.unit);
    const old = previousStation.find((item) => item.id === row.id);
    const unitId =
      product.parentComponents.find((item) => item.componentProductId === row.id)?.unit.id ??
      product.cocktailGarnishes.find((item) => item.garnishId === row.id)?.unit.id;
    const unchanged = old && old.unitId === unitId && Number(old.amount) === Number(row.amount);
    if (previous && unchanged) return { ...previous, name: row.name };
    return {
      ...row,
      amount: mass ? row.amount : "",
      unit: mass ? row.unit : "",
      netNeedsReview: Boolean(
        mass &&
        previous &&
        (previous.netNeedsReview ||
          convertProcessAmount(Number(row.amount), row.unit, previous.unit) !==
            Number(previous.amount)),
      ),
      netAmount: mass && previous ? previous.netAmount : "",
      netUnit: mass && previous ? previous.netUnit : mass ? row.unit : "",
    };
  });
  const removed = new Set(
    previousStation.filter((old) => !rows.some((row) => row.id === old.id)).map((row) => row.id),
  );
  const synced = { ...draft, ingredients };
  for (const row of rows) {
    const old = previousStation.find((item) => item.id === row.id);
    const unitId =
      product.parentComponents.find((item) => item.componentProductId === row.id)?.unit.id ??
      product.cocktailGarnishes.find((item) => item.garnishId === row.id)?.unit.id;
    if (!old || (old.unitId === unitId && Number(old.amount) === Number(row.amount))) continue;
    const inputs = synced.operations
      .flatMap((operation) => operation.inputs)
      .filter((input) => input.source?.kind === "ingredient" && input.source.id === row.id);
    if (inputs.length > 1) inputs.forEach((input) => (input.needsReview = true));
  }
  if (removed.size) {
    removeProcessSources(synced, removed, "station");
    if (!synced.output)
      await tx.product.update({
        where: { id: productId },
        data: { outputAmount: null, outputUnitId: null },
      });
  }
  const finalBeforeRepair = synced.finalOutputId;
  removeOrphanProcessSources(synced);
  if (finalBeforeRepair && !synced.finalOutputId)
    await tx.product.update({
      where: { id: productId },
      data: { outputAmount: null, outputUnitId: null },
    });
  await tx.productProcessCard.update({
    where: { productId },
    data: {
      draft: synced as unknown as Prisma.InputJsonValue,
      stale: needsProcessReview(synced),
    },
  });
}

export async function saveProcessDraft(
  tx: Prisma.TransactionClient,
  productId: string,
  value: unknown,
) {
  const parsed = draftSchema.safeParse(value);
  if (!parsed.success) throw new BadRequestException("Некорректная технологическая карта");
  assertIngredientMasses(parsed.data);
  if (!parsed.data.finalOutputId || !parsed.data.output)
    throw new BadRequestException("Выберите итоговый выход технологической карты");
  if (
    parsed.data.operations.some((operation) =>
      [...operation.inputs, ...operation.outputs, ...operation.waste].some(
        (row) => !["г", "кг"].includes(row.unit),
      ),
    )
  )
    throw new BadRequestException("Укажите массу входов, выходов и отходов в г или кг");
  if (parsed.data.classicDetails) delete parsed.data.classicDetails.ingredients;
  if (!parsed.data.saleConditions) throw new BadRequestException("Укажите условия реализации");
  const product = await tx.product.findUniqueOrThrow({
    where: { id: productId },
    select: {
      outputAmount: true,
      outputUnit: { select: { label: true } },
      parentComponents: {
        select: {
          componentProductId: true,
          amount: true,
          unit: { select: { label: true } },
          products_product_components_componentProductIdToproducts: { select: { name: true } },
        },
      },
      cocktailGarnishes: {
        select: {
          garnishId: true,
          amount: true,
          unit: { select: { label: true } },
          garnish: { select: { name: true } },
        },
      },
    },
  });
  if (parsed.data.ingredients) {
    const actual = new Map([
      ...product.parentComponents.map(
        (row) =>
          [
            row.componentProductId,
            {
              name: row.products_product_components_componentProductIdToproducts.name,
              amount: Number(row.amount),
              unit: row.unit.label,
            },
          ] as const,
      ),
      ...product.cocktailGarnishes.map(
        (row) =>
          [
            row.garnishId,
            {
              name: row.garnish.name,
              amount: Number(row.amount),
              unit: row.unit.label,
            },
          ] as const,
      ),
    ]);
    if (
      parsed.data.ingredients.some((row) => {
        const current = actual.get(row.id);
        return !current || current.name !== row.name;
      })
    )
      throw new BadRequestException(
        "Исходный продукт должен совпадать с составом обычной карточки",
      );
    const existing = await tx.productProcessCard.findUnique({
      where: { productId },
      select: { draft: true },
    });
    const oldDraft = existing ? (normalizeProcessDraft(existing.draft) as Draft) : undefined;
    const removed = new Set(
      [...actual.keys()].filter((id) => !parsed.data.ingredients!.some((row) => row.id === id)),
    );
    if ([...removed].some((id) => !oldDraft?.ingredients?.some((row) => row.id === id)))
      throw new BadRequestException("Состав изменился. Откройте технологическую карту повторно");
    const requestedOrigin = parsed.data.reviewOrigin;
    delete parsed.data.reviewOrigin;
    if (oldDraft?.reviewOrigin) parsed.data.reviewOrigin = oldDraft.reviewOrigin;
    const removedIngredient = oldDraft?.ingredients?.some(
      (row) => !parsed.data.ingredients!.some((next) => next.id === row.id) && !actual.has(row.id),
    );
    const outputIds = new Set(
      parsed.data.operations.flatMap((op) => op.outputs.map((row) => row.id)),
    );
    const removedOutput = oldDraft?.operations.some((op) =>
      op.outputs.some((row) => !outputIds.has(row.id)),
    );
    if (removedIngredient || (removedOutput && requestedOrigin === "process")) {
      const origin = requestedOrigin === "process" ? "process" : "station";
      parsed.data.reviewOrigin =
        parsed.data.reviewOrigin && parsed.data.reviewOrigin !== origin ? "both" : origin;
    }

    if (removed.size) {
      removeProcessSources(parsed.data, removed, "process");
      await tx.productComponent.deleteMany({
        where: { parentProductId: productId, componentProductId: { in: [...removed] } },
      });
      await tx.cocktailGarnish.deleteMany({
        where: { cocktailId: productId, garnishId: { in: [...removed] } },
      });
    }
    for (const row of parsed.data.ingredients) {
      const previous = oldDraft?.ingredients?.find((item) => item.id === row.id);
      if (
        !previous ||
        convertProcessAmount(Number(row.netAmount), row.netUnit, previous.netUnit) ===
          Number(previous.netAmount)
      )
        continue;
      const inputs = parsed.data.operations
        .flatMap((operation) => operation.inputs)
        .filter((input) => input.source?.kind === "ingredient" && input.source.id === row.id);
      if (inputs.length === 1) updateProcessInputs(parsed.data, row.id, row.netAmount, row.netUnit);
      else if (inputs.length > 1) {
        for (const input of inputs) {
          if (input.needsReview !== false) input.needsReview = true;
        }
      }
    }
  }
  const available = new Map<string, { amount: number; unit: string }>([
    ...product.parentComponents.map(
      (row) =>
        [
          `ingredient:${row.componentProductId}`,
          { amount: Number(row.amount), unit: row.unit.label },
        ] as const,
    ),
    ...product.cocktailGarnishes.map(
      (row) =>
        [
          `ingredient:${row.garnishId}`,
          { amount: Number(row.amount), unit: row.unit.label },
        ] as const,
    ),
  ]);
  // Входы операций используют нетто после подготовки. Старые карты без замеров
  // продолжают использовать состав продукта.
  for (const row of parsed.data.ingredients ?? []) {
    available.set(`ingredient:${row.id}`, { amount: Number(row.netAmount), unit: row.netUnit });
  }
  const used = new Map<string, number>();
  for (const operation of parsed.data.operations) {
    for (const row of operation.inputs) {
      if (row.needsReview) throw new BadRequestException("Проверьте количества входов операций");
      if (!row.source) throw new BadRequestException("Выберите источник входа операции");
      const key = `${row.source.kind}:${row.source.id}`;
      const source = available.get(key);
      const converted = source
        ? convertProcessAmount(Number(row.amount), row.unit, source.unit)
        : null;
      const total = (used.get(key) ?? 0) + (converted ?? 0);
      if (!source || !row.amount || converted === null || total > source.amount + 0.000001)
        throw new BadRequestException("Проверьте источник, единицу и доступное количество входа");
      used.set(key, total);
    }
    for (const row of operation.outputs) {
      available.set(`output:${row.id}`, { amount: Number(row.amount), unit: row.unit });
    }
  }
  if (parsed.data.finalOutputId) {
    const final = available.get(`output:${parsed.data.finalOutputId}`);
    if (
      !final ||
      !parsed.data.output ||
      final.amount !== Number(parsed.data.output.amount) ||
      final.unit !== parsed.data.output.unit
    )
      throw new BadRequestException("Итоговый выход должен совпадать с выбранным продуктом");
  }
  const output = parsed.data.output;
  if (output) {
    const unit = await tx.unit.findFirst({
      where: { label: output.unit, venueId: null },
      select: { id: true },
    });
    if (!unit) throw new BadRequestException("Единица итогового выхода не найдена");
    await tx.product.update({
      where: { id: productId },
      data: { outputAmount: Number(output.amount), outputUnitId: unit.id },
    });
  } else {
    await tx.product.update({
      where: { id: productId },
      data: { outputAmount: null, outputUnitId: null },
    });
  }
  await tx.productProcessCard.upsert({
    where: { productId },
    create: { productId, draft: parsed.data as Prisma.InputJsonValue },
    update: { draft: parsed.data as Prisma.InputJsonValue, stale: false },
  });
}

@Injectable()
export class ProductProcessCardService {
  constructor(
    private readonly repository: ProductsRepository,
    private readonly access: ProductContextAccess,
  ) {}

  private async product(context: CreateProductContext, id: string, tx: Prisma.TransactionClient) {
    const product = await tx.product.findFirst({
      where: {
        id,
        venueId: context.venueId,
        type: { in: ["PREPARATION", "GARNISH", "COCKTAIL"] },
        status: "ACTIVE",
      },
      select: { id: true },
    });
    if (!product) throw new NotFoundException("Продукт не найден");
  }

  private async lock(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM products WHERE id = ${id}::uuid FOR UPDATE`;
  }

  private async read(tx: Prisma.TransactionClient, id: string) {
    const card = await tx.productProcessCard.findUnique({ where: { productId: id } });
    if (!card) return null;
    const draft = normalizeProcessDraft(card.draft) as Draft;
    if (!draft || !Array.isArray(draft.operations))
      throw new BadRequestException("Не удалось прочитать технологическую карту");
    const product = await tx.product.findUniqueOrThrow({
      where: { id },
      select: {
        parentComponents: { select: { componentProductId: true } },
        cocktailGarnishes: { select: { garnishId: true } },
      },
    });
    const station = new Set([
      ...product.parentComponents.map((row) => row.componentProductId),
      ...product.cocktailGarnishes.map((row) => row.garnishId),
    ]);
    linkLegacyProcessSources(draft);
    const removed = new Set<string>();
    for (const row of draft.ingredients ?? []) if (!station.has(row.id)) removed.add(row.id);
    for (const operation of draft.operations) {
      for (const row of operation.inputs)
        if (row.source?.kind === "ingredient" && !station.has(row.source.id))
          removed.add(row.source.id);
    }
    if (removed.size) {
      if (draft.ingredients)
        draft.ingredients = draft.ingredients.filter((row) => !removed.has(row.id));
      removeProcessSources(draft, removed, "station");
    }
    removeOrphanProcessSources(draft);
    return { ...card, draft, stale: needsProcessReview(draft) };
  }

  async get(context: CreateProductContext, id: string) {
    await this.access.assert(context, "view_products");
    return this.repository.databaseClient.$transaction(async (tx) => {
      await this.product(context, id, tx);
      return this.read(tx, id);
    });
  }

  async acknowledgeReview(context: CreateProductContext, id: string, origin: string) {
    await this.access.assert(context, "manage_products");
    return this.repository.databaseClient.$transaction(async (tx) => {
      await this.product(context, id, tx);
      await this.lock(tx, id);
      const stored = await tx.productProcessCard.findUnique({
        where: { productId: id },
        select: { draft: true },
      });
      const card = await this.read(tx, id);
      if (!card) throw new NotFoundException("Технологическая карта не найдена");
      const draft = { ...(card.draft as Draft) };
      if (origin !== "station" && origin !== "process")
        throw new BadRequestException("Некорректный вид карточки");
      if (draft.reviewOrigin === "both")
        draft.reviewOrigin = origin === "station" ? "process" : "station";
      else if (draft.reviewOrigin === origin) delete draft.reviewOrigin;
      if ((stored?.draft as unknown as Draft | undefined)?.finalOutputId && !draft.finalOutputId)
        await tx.product.update({
          where: { id },
          data: { outputAmount: null, outputUnitId: null },
        });
      await tx.productProcessCard.update({
        where: { productId: id },
        data: {
          draft: draft as unknown as Prisma.InputJsonValue,
          stale: needsProcessReview(draft),
        },
      });
      return this.read(tx, id);
    });
  }

  async save(context: CreateProductContext, id: string, body: unknown) {
    const parsed = draftSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException("Некорректная технологическая карта");
    await this.access.assert(context, "manage_products");
    return this.repository.databaseClient.$transaction(async (tx) => {
      await this.product(context, id, tx);
      await this.lock(tx, id);
      await saveProcessDraft(tx, id, parsed.data);
      return this.read(tx, id);
    });
  }

  private async snapshot(tx: Prisma.TransactionClient, id: string, draft: Draft) {
    const product = await tx.product.findUniqueOrThrow({
      where: { id },
      select: {
        name: true,
        technology: true,
        comment: true,
        outputAmount: true,
        outputUnit: { select: { id: true, label: true } },
        parentComponents: {
          orderBy: { position: "asc" },
          select: {
            componentProductId: true,
            amount: true,
            products_product_components_componentProductIdToproducts: { select: { name: true } },
            unit: { select: { id: true, label: true } },
          },
        },
        cocktailGarnishes: {
          orderBy: { position: "asc" },
          select: {
            garnishId: true,
            amount: true,
            garnish: { select: { name: true } },
            unit: { select: { id: true, label: true } },
          },
        },
      },
    });
    return {
      ...draft,
      product: {
        id,
        name: product.name,
        technology: product.technology,
        comment: product.comment,
      },
      components: product.parentComponents.map((row) => ({
        productId: row.componentProductId,
        name: row.products_product_components_componentProductIdToproducts.name,
        amount: row.amount.toString(),
        unitId: row.unit.id,
        unit: row.unit.label,
      })),
      garnishes: product.cocktailGarnishes.map((row) => ({
        productId: row.garnishId,
        name: row.garnish.name,
        amount: row.amount.toString(),
        unitId: row.unit.id,
        unit: row.unit.label,
      })),
    };
  }

  async pdfContent(context: CreateProductContext, id: string) {
    await this.access.assert(context, "view_products");
    return this.repository.databaseClient.$transaction(async (tx) => {
      await this.product(context, id, tx);
      await this.lock(tx, id);
      const card = await this.read(tx, id);
      if (!card) throw new NotFoundException("Технологическая карта не найдена");
      const parsed = draftSchema.safeParse(card.draft);
      if (!parsed.success) throw new BadRequestException("Некорректная технологическая карта");
      return this.snapshot(tx, id, parsed.data);
    });
  }
}
