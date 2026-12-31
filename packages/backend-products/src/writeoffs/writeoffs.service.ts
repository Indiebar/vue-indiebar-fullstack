import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, DATABASE_CLIENT, type PrismaClient } from "@indiebar/database";
import { OrganizationsService } from "@indiebar/backend-organizations";

export const writeoffReasons = [
  "EXPIRATION",
  "SPOILAGE",
  "SPILLAGE",
  "DAMAGE",
  "PREPARATION_ERROR",
  "GUEST_RETURN",
  "RECIPE_DEVELOPMENT",
  "TASTING",
  "STAFF_TRAINING",
  "COMPLIMENTARY",
  "INTERNAL_USE",
  "INVENTORY_SHORTAGE",
  "OTHER",
] as const;
export type WriteoffReason = (typeof writeoffReasons)[number];
export type WriteoffContext = { userId: string; companyId: string; venueId: string };
export type WriteoffInput = {
  productId: string;
  quantity: string;
  unitId: string;
  reason: WriteoffReason;
  comment?: string;
};
export type WriteoffUpdateInput = Omit<WriteoffInput, "productId"> & { productId?: string };
export type WriteoffListQuery = {
  year: number;
  month: number;
  search?: string;
  reason?: WriteoffReason;
  type?: "INGREDIENT" | "PREPARATION" | "GARNISH" | "COCKTAIL";
  category?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

type MonthRange = { start: Date; end: Date };
type ProductSnapshot = {
  id: string;
  name: string;
  type: "INGREDIENT" | "PREPARATION" | "GARNISH" | "COCKTAIL";
  categoryName: string | null;
};
type StoredWriteoff = {
  id: string;
  actorId: string;
  productId: string | null;
  productName: string;
  productType: ProductSnapshot["type"];
  categoryName: string | null;
  quantity: Prisma.Decimal;
  unitId: string;
  unitLabel: string;
  reason: WriteoffReason;
  comment: string | null;
  createdAt: Date;
};

@Injectable()
export class WriteoffsService {
  constructor(
    @Inject(DATABASE_CLIENT) private readonly database: PrismaClient,
    private readonly organizations: OrganizationsService,
  ) {}

  async options(context: WriteoffContext) {
    const workspace = await this.workspace(context);
    const [units, categories] = await Promise.all([
      this.database.unit.findMany({
        where: { venueId: null, code: { not: "bar-spoon" } },
        orderBy: { label: "asc" },
        select: { id: true, label: true },
      }),
      this.database.productWriteoff.findMany({
        where: { venueId: context.venueId },
        select: {
          categoryName: true,
          product: {
            select: {
              ingredient: { select: { category: { select: { name: true } } } },
              preparation: { select: { category: { select: { name: true } } } },
              cocktailCategories: { select: { referenceValue: { select: { label: true } } } },
            },
          },
        },
      }),
    ]);
    return {
      units,
      reasons: writeoffReasons,
      categories: [
        ...new Set(
          categories.flatMap(({ categoryName, product }) => {
            if (!product) return categoryName ? [categoryName] : [];
            const currentCategory = productCategory(product);
            return currentCategory ? [currentCategory] : [];
          }),
        ),
      ].sort((left, right) => left.localeCompare(right, "ru")),
      timeZone: workspace.venue.timeZone,
      ...localYearMonth(workspace.venue.timeZone, new Date()),
    };
  }

  async search(context: WriteoffContext, query: string) {
    await this.workspace(context);
    const normalized = query.trim().replace(/\s+/gu, " ");
    if (normalized.length < 2) return [];
    const products = await this.database.product.findMany({
      where: {
        name: { contains: normalized, mode: "insensitive" },
        OR: [{ venueId: context.venueId }, { venueId: null, type: "INGREDIENT" }],
      },
      orderBy: [{ nameNormalized: "asc" }, { id: "asc" }],
      take: 20,
      select: {
        id: true,
        type: true,
        name: true,
        status: true,
        ingredient: { select: { category: { select: { name: true } } } },
        preparation: { select: { category: { select: { name: true } } } },
        cocktailCategories: { select: { referenceValue: { select: { label: true } } } },
      },
    });
    return products.map((product) => ({
      id: product.id,
      type: product.type,
      name: product.name,
      status: product.status,
      categoryName: productCategory(product),
    }));
  }

  async list(context: WriteoffContext, input: WriteoffListQuery) {
    const { venue } = await this.workspace(context);
    const range = this.selectedRange(venue.timeZone, input.year, input.month, new Date());
    const limit = [10, 20, 30].includes(input.limit ?? 20) ? (input.limit ?? 20) : 20;
    const page = Math.max(input.page ?? 1, 1);
    const from = input.from ? this.parseDate(input.from, venue.timeZone) : range.start;
    const to = input.to ? this.parseDate(input.to, venue.timeZone) : range.end;
    if (from >= to || from < range.start || to > range.end) {
      throw new BadRequestException("Диапазон дат должен находиться внутри выбранного месяца");
    }
    const filterConditions: Prisma.ProductWriteoffWhereInput[] = [];
    if (input.search?.trim()) {
      const search = input.search.trim();
      filterConditions.push({
        OR: [
          { product: { is: { name: { contains: search, mode: "insensitive" } } } },
          { product: { is: null }, productName: { contains: search, mode: "insensitive" } },
        ],
      });
    }
    if (input.category) {
      filterConditions.push({
        OR: [
          {
            product: { is: { ingredient: { is: { category: { is: { name: input.category } } } } } },
          },
          {
            product: {
              is: { preparation: { is: { category: { is: { name: input.category } } } } },
            },
          },
          {
            product: {
              is: { cocktailCategories: { some: { referenceValue: { label: input.category } } } },
            },
          },
          { product: { is: null }, categoryName: input.category },
        ],
      });
    }
    const where: Prisma.ProductWriteoffWhereInput = {
      venueId: context.venueId,
      createdAt: { gte: from, lt: to },
      ...(input.reason ? { reason: input.reason } : {}),
      ...(input.type ? { productType: input.type } : {}),
      ...(filterConditions.length ? { AND: filterConditions } : {}),
    };
    const [rows, totalRecords] = await Promise.all([
      this.database.productWriteoff.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          product: {
            select: {
              name: true,
              type: true,
              ingredient: { select: { category: { select: { name: true } } } },
              preparation: { select: { category: { select: { name: true } } } },
              cocktailCategories: { select: { referenceValue: { select: { label: true } } } },
            },
          },
        },
      }),
      this.database.productWriteoff.count({ where }),
    ]);
    const workspace = await this.workspace(context);
    const { start: currentStart } = this.currentRange(venue.timeZone, new Date());
    return {
      items: rows.map((row) => {
        const roleCanManage = ["BAR_MANAGER", "CHEF_BARTENDER"].includes(workspace.role);
        const canEdit =
          row.createdAt >= currentStart && (row.actorId === context.userId || roleCanManage);
        return {
          id: row.id,
          productId: row.productId,
          productName: row.product?.name ?? row.productName,
          productType: row.product?.type ?? row.productType,
          categoryName: row.product ? productCategory(row.product) : row.categoryName,
          quantity: row.quantity.toString(),
          unitId: row.unitId,
          unitLabel: row.unitLabel,
          reason: row.reason,
          comment: row.comment,
          createdAt: row.createdAt.toISOString(),
          canEdit,
          canDelete: canEdit,
        };
      }),
      totalRecords,
    };
  }

  async getRangeForExport(context: WriteoffContext, from: string, to: string) {
    const { venue } = await this.workspace(context);
    const range = this.exportRange(venue.timeZone, from, to, new Date());
    const rows = await this.database.productWriteoff.findMany({
      where: { venueId: context.venueId, createdAt: { gte: range.start, lt: range.end } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: {
        product: {
          select: {
            name: true,
            type: true,
            ingredient: { select: { category: { select: { name: true } } } },
            preparation: { select: { category: { select: { name: true } } } },
            cocktailCategories: { select: { referenceValue: { select: { label: true } } } },
          },
        },
      },
    });
    return rows.map((row) => ({
      productName: row.product?.name ?? row.productName,
      productType: row.product?.type ?? row.productType,
      categoryName: row.product ? productCategory(row.product) : row.categoryName,
      createdAt: row.createdAt,
      reason: row.reason,
      comment: row.comment,
      quantity: row.quantity.toString(),
      unitLabel: row.unitLabel,
    }));
  }

  async getVenueTimeZone(context: WriteoffContext) {
    const { venue } = await this.workspace(context);
    return venue.timeZone;
  }

  async create(context: WriteoffContext, rows: WriteoffInput[]) {
    const workspace = await this.workspace(context);
    const { venue } = workspace;
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 50) {
      throw new BadRequestException("Добавьте от 1 до 50 продуктов");
    }
    return this.database.$transaction(async (transaction) => {
      const now = new Date();
      const { start, end } = this.currentRange(venue.timeZone, now);
      if (now < start || now >= end) throw new BadRequestException("Месяц уже закрыт");
      const created: StoredWriteoff[] = [];
      for (const row of rows) {
        this.validate(row);
        const product = await this.findProduct(transaction, context.venueId, row.productId);
        const unit = await transaction.unit.findFirst({
          where: { id: row.unitId, venueId: null, code: { not: "bar-spoon" } },
          select: { id: true, label: true },
        });
        if (!product || !unit)
          throw new BadRequestException("Выберите доступный продукт и системную единицу");
        const item = await transaction.productWriteoff.create({
          data: {
            companyId: context.companyId,
            venueId: context.venueId,
            actorId: context.userId,
            productId: product.id,
            productName: product.name,
            productType: product.type,
            categoryName: product.categoryName,
            quantity: new Prisma.Decimal(row.quantity),
            unitId: unit.id,
            unitLabel: unit.label,
            reason: row.reason,
            comment: row.comment?.trim() || null,
            createdAt: now,
          },
        });
        await this.audit(transaction, context, item.id, "writeoff.created", {
          name: product.name,
          productType: product.type,
          writeoffReason: row.reason,
          changes: [
            `Количество: ${row.quantity} ${unit.label}`,
            `Причина: ${writeoffReasonLabel(row.reason)}`,
          ],
        });
        created.push(item);
      }
      return created.map((item) => this.toResponse(item, context, workspace.role, start));
    });
  }

  async update(context: WriteoffContext, id: string, input: WriteoffUpdateInput) {
    const { venue } = await this.workspace(context);
    return this.database.$transaction(async (transaction) => {
      const current = await transaction.productWriteoff.findFirst({
        where: { id, venueId: context.venueId },
      });
      if (!current) throw new NotFoundException("Списание не найдено");
      const { start, end } = this.currentRange(venue.timeZone, new Date());
      if (current.createdAt < start || current.createdAt >= end) {
        throw new BadRequestException("Прошлый месяц доступен только для чтения");
      }
      const workspace = await this.workspace(context);
      this.assertCanEdit(context, current.actorId, workspace.role);
      this.validate(input);
      const product = input.productId
        ? await this.findProduct(transaction, context.venueId, input.productId)
        : null;
      const unit = await transaction.unit.findFirst({
        where: { id: input.unitId, venueId: null, code: { not: "bar-spoon" } },
        select: { id: true, label: true },
      });
      if ((input.productId && !product) || !unit) {
        throw new BadRequestException("Выберите доступный продукт и системную единицу");
      }
      const quantity = new Prisma.Decimal(input.quantity);
      const comment = input.comment?.trim() || null;
      const changes = diffWriteoff(current, product, quantity, unit.label, input.reason, comment);
      if (!changes.length) return this.toResponse(current, context, workspace.role, start);
      const updated = await transaction.productWriteoff.update({
        where: { id },
        data: {
          ...(product
            ? {
                productId: product.id,
                productName: product.name,
                productType: product.type,
                categoryName: product.categoryName,
              }
            : {}),
          quantity,
          unitId: unit.id,
          unitLabel: unit.label,
          reason: input.reason,
          comment,
        },
      });
      await this.audit(transaction, context, id, "writeoff.updated", {
        name: product?.name ?? current.productName,
        productType: product?.type ?? current.productType,
        writeoffReason: input.reason,
        changes,
      });
      return this.toResponse(updated, context, workspace.role, start);
    });
  }

  async remove(context: WriteoffContext, id: string) {
    const { venue } = await this.workspace(context);
    return this.database.$transaction(async (transaction) => {
      const item = await transaction.productWriteoff.findFirst({
        where: { id, venueId: context.venueId },
      });
      if (!item) throw new NotFoundException("Списание не найдено");
      const { start, end } = this.currentRange(venue.timeZone, new Date());
      if (item.createdAt < start || item.createdAt >= end) {
        throw new BadRequestException("Прошлый месяц доступен только для чтения");
      }
      const workspace = await this.workspace(context);
      this.assertCanEdit(context, item.actorId, workspace.role);
      await this.audit(transaction, context, item.id, "writeoff.deleted", {
        name: item.productName,
        productType: item.productType,
        writeoffReason: item.reason,
        changes: [
          `Удалено списание: ${item.productName}, ${item.quantity.toString()} ${item.unitLabel}, ${writeoffReasonLabel(item.reason)}`,
        ],
      });
      await transaction.productWriteoff.delete({ where: { id } });
      return { accepted: true };
    });
  }

  private workspace(context: WriteoffContext) {
    return this.organizations
      .findWorkspaceForUser(context.userId, context.companyId, context.venueId)
      .then(async (workspace) => {
        if (!workspace) throw new NotFoundException("Рабочее пространство не найдено");
        const venue = await this.database.venue.findFirst({
          where: { id: context.venueId, companyId: context.companyId },
          select: { id: true, name: true, timeZone: true },
        });
        if (!venue) throw new NotFoundException("Рабочее пространство не найдено");
        return { ...workspace, venue };
      });
  }

  private async findProduct(
    database: Prisma.TransactionClient,
    venueId: string,
    productId: string,
  ): Promise<ProductSnapshot | null> {
    const product = await database.product.findFirst({
      where: {
        id: productId,
        OR: [{ venueId }, { venueId: null, type: "INGREDIENT" }],
      },
      select: {
        id: true,
        name: true,
        type: true,
        ingredient: { select: { category: { select: { name: true } } } },
        preparation: { select: { category: { select: { name: true } } } },
        cocktailCategories: { select: { referenceValue: { select: { label: true } } } },
      },
    });
    return product
      ? {
          id: product.id,
          name: product.name,
          type: product.type,
          categoryName: productCategory(product),
        }
      : null;
  }

  private validate(row: Pick<WriteoffInput, "quantity" | "reason" | "comment">) {
    if (!writeoffReasons.includes(row.reason))
      throw new BadRequestException("Выберите причину списания");
    if (!/^(?:0|[1-9]\d{0,8})(?:\.\d{1,3})?$/.test(row.quantity) || Number(row.quantity) <= 0) {
      throw new BadRequestException(
        "Количество должно быть положительным числом с точностью до 3 знаков",
      );
    }
    if (row.reason === "OTHER" && !row.comment?.trim()) {
      throw new BadRequestException("Для причины «Другое» укажите комментарий");
    }
  }

  private async audit(
    transaction: Prisma.TransactionClient,
    context: WriteoffContext,
    id: string,
    eventType: "writeoff.created" | "writeoff.updated" | "writeoff.deleted",
    metadata: Prisma.InputJsonObject,
  ) {
    await transaction.auditEvent.create({
      data: {
        eventType,
        actorType: "USER",
        actorId: context.userId,
        companyId: context.companyId,
        venueId: context.venueId,
        entityType: "PRODUCT_WRITEOFF",
        entityId: id,
        metadata,
      },
    });
  }

  private assertCanEdit(context: WriteoffContext, actorId: string, role: string) {
    if (actorId !== context.userId && !["BAR_MANAGER", "CHEF_BARTENDER"].includes(role)) {
      throw new ForbiddenException("Можно изменять только свои списания");
    }
  }

  private toResponse(
    row: StoredWriteoff,
    context: WriteoffContext,
    role: string,
    currentStart: Date,
  ) {
    const roleCanManage = ["BAR_MANAGER", "CHEF_BARTENDER"].includes(role);
    const canEdit =
      row.createdAt >= currentStart && (row.actorId === context.userId || roleCanManage);
    return {
      id: row.id,
      productId: row.productId,
      productName: row.productName,
      productType: row.productType,
      categoryName: row.categoryName,
      quantity: row.quantity.toString(),
      unitId: row.unitId,
      unitLabel: row.unitLabel,
      reason: row.reason,
      comment: row.comment,
      createdAt: row.createdAt.toISOString(),
      canEdit,
      canDelete: canEdit,
    };
  }

  private selectedRange(zone: string, year: number, month: number, now: Date): MonthRange {
    if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
      throw new BadRequestException("Некорректный месяц");
    }
    const current = localYearMonth(zone, now);
    const requestedIndex = year * 12 + month - 1;
    const currentIndex = current.year * 12 + current.month - 1;
    if (requestedIndex > currentIndex || requestedIndex < currentIndex - 11) {
      throw new BadRequestException("Выбранный месяц недоступен для журнала списаний");
    }
    return {
      start: zonedMonthStart(zone, year, month),
      end: zonedMonthStart(zone, month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1),
    };
  }

  private currentRange(zone: string, now: Date): MonthRange {
    const { year, month } = localYearMonth(zone, now);
    return {
      start: zonedMonthStart(zone, year, month),
      end: zonedMonthStart(zone, month === 12 ? year + 1 : year, month === 12 ? 1 : month + 1),
    };
  }

  private exportRange(zone: string, from: string, to: string, now: Date): MonthRange {
    const startDate = this.parseCalendarDate(from);
    const endDate = this.parseCalendarDate(to);
    if (from > to)
      throw new BadRequestException("Начало периода не может быть позже его окончания");

    const current = localCalendarDate(zone, now);
    const currentMonthIndex = current.year * 12 + current.month - 1;
    const firstRetainedMonthIndex = currentMonthIndex - 11;
    const firstRetainedYear = Math.floor(firstRetainedMonthIndex / 12);
    const firstRetainedMonth = (firstRetainedMonthIndex % 12) + 1;
    const firstRetainedDate = `${firstRetainedYear}-${String(firstRetainedMonth).padStart(2, "0")}-01`;
    const currentDate = `${current.year}-${String(current.month).padStart(2, "0")}-${String(current.day).padStart(2, "0")}`;
    if (from < firstRetainedDate || to > currentDate) {
      throw new BadRequestException("Период выгрузки должен быть в пределах доступных списаний");
    }

    const dayAfterEnd = new Date(Date.UTC(endDate.year, endDate.month - 1, endDate.day + 1));
    return {
      start: zonedDateStart(zone, startDate.year, startDate.month, startDate.day),
      end: zonedDateStart(
        zone,
        dayAfterEnd.getUTCFullYear(),
        dayAfterEnd.getUTCMonth() + 1,
        dayAfterEnd.getUTCDate(),
      ),
    };
  }

  private parseCalendarDate(value: string) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
    if (!match) throw new BadRequestException("Укажите даты в формате ГГГГ-ММ-ДД");
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const normalized = new Date(Date.UTC(year, month - 1, day));
    if (
      year < 2000 ||
      month < 1 ||
      month > 12 ||
      day < 1 ||
      day > 31 ||
      normalized.getUTCFullYear() !== year ||
      normalized.getUTCMonth() + 1 !== month ||
      normalized.getUTCDate() !== day
    ) {
      throw new BadRequestException("Указана некорректная дата периода");
    }
    return { year, month, day };
  }

  private parseDate(value: string, timeZone: string) {
    const calendarDate = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
    if (calendarDate) {
      const year = Number(calendarDate[1]);
      const month = Number(calendarDate[2]);
      const day = Number(calendarDate[3]);
      if (month < 1 || month > 12 || day < 1 || day > 31) {
        throw new BadRequestException("Некорректная дата фильтра");
      }
      const normalized = new Date(Date.UTC(year, month - 1, day));
      if (
        normalized.getUTCFullYear() !== year ||
        normalized.getUTCMonth() + 1 !== month ||
        normalized.getUTCDate() !== day
      ) {
        throw new BadRequestException("Некорректная дата фильтра");
      }
      return zonedDateStart(timeZone, year, month, day);
    }
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException("Некорректная дата фильтра");
    return date;
  }
}

function productCategory(product: {
  ingredient?: { category: { name: string } } | null;
  preparation?: { category: { name: string } } | null;
  cocktailCategories?: Array<{ referenceValue: { label: string } }>;
}) {
  return (
    product.ingredient?.category.name ??
    product.preparation?.category.name ??
    product.cocktailCategories?.map(({ referenceValue }) => referenceValue.label).join(", ") ??
    null
  );
}

function localYearMonth(zone: string, date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "numeric",
  }).formatToParts(date);
  return {
    year: Number(parts.find(({ type }) => type === "year")?.value),
    month: Number(parts.find(({ type }) => type === "month")?.value),
  };
}

function localCalendarDate(zone: string, date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  return {
    year: Number(parts.find(({ type }) => type === "year")?.value),
    month: Number(parts.find(({ type }) => type === "month")?.value),
    day: Number(parts.find(({ type }) => type === "day")?.value),
  };
}

function zonedMonthStart(zone: string, year: number, month: number) {
  return zonedDateStart(zone, year, month, 1);
}

function zonedDateStart(zone: string, year: number, month: number, day: number) {
  const target = Date.UTC(year, month - 1, day);
  let timestamp = target;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const representedParts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(timestamp));
    const values = Object.fromEntries(representedParts.map(({ type, value }) => [type, value]));
    const represented = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second),
    );
    timestamp += target - represented;
  }
  return new Date(timestamp);
}

function diffWriteoff(
  current: {
    productId: string | null;
    productName: string;
    quantity: Prisma.Decimal;
    unitLabel: string;
    reason: WriteoffReason;
    comment: string | null;
  },
  product: ProductSnapshot | null,
  quantity: Prisma.Decimal,
  unitLabel: string,
  reason: WriteoffReason,
  comment: string | null,
) {
  const values = [
    ...(product
      ? [
          [
            "Продукт",
            `${current.productName} (${current.productId ?? "удалён"})`,
            `${product.name} (${product.id})`,
          ] as const,
        ]
      : []),
    [
      "Количество",
      `${current.quantity.toString()} ${current.unitLabel}`,
      `${quantity.toString()} ${unitLabel}`,
    ],
    ["Причина", writeoffReasonLabel(current.reason), writeoffReasonLabel(reason)],
    ["Комментарий", current.comment ?? "—", comment ?? "—"],
  ] as const;
  return values.flatMap(([label, before, after]) =>
    before === after ? [] : [`${label}: ${before} → ${after}`],
  );
}

function writeoffReasonLabel(reason: WriteoffReason) {
  return (
    {
      EXPIRATION: "Истёк срок годности",
      SPOILAGE: "Порча / нарушение условий хранения",
      SPILLAGE: "Пролив / просыпание",
      DAMAGE: "Бой / повреждение упаковки с потерей продукта",
      PREPARATION_ERROR: "Ошибка приготовления",
      GUEST_RETURN: "Возврат гостя / претензия к качеству",
      RECIPE_DEVELOPMENT: "Проработка рецептуры",
      TASTING: "Дегустация / контроль качества",
      STAFF_TRAINING: "Обучение сотрудников",
      COMPLIMENTARY: "Угощение / комплимент",
      INTERNAL_USE: "Внутреннее потребление",
      INVENTORY_SHORTAGE: "Недостача при инвентаризации",
      OTHER: "Другое",
    }[reason] ?? reason
  );
}
