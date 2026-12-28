import { createRequire } from "node:module";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { finished } from "node:stream/promises";
import PDFDocument from "pdfkit";
import { ZipArchive } from "archiver";
import { BadRequestException, Injectable } from "@nestjs/common";
import {
  ProductExportReadService,
  convertProcessAmount,
  processEfficiencyLines,
  type ProductExportSnapshot,
} from "@indiebar/backend-products";
import type { ExportKind, ExportParameters } from "./export.dto.js";

export type RenderedExport = {
  path: string;
  fileName: string;
  contentType: string;
  size: bigint;
  cleanup: () => Promise<void>;
};
const require = createRequire(import.meta.url);
const cyrillicFont =
  require.resolve("@fontsource/noto-sans/files/noto-sans-cyrillic-400-normal.woff");
const latinFont = require.resolve("@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff");
const cyrillicBoldFont =
  require.resolve("@fontsource/noto-sans/files/noto-sans-cyrillic-700-normal.woff");
const latinBoldFont =
  require.resolve("@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff");
type ExportRenderRequest = {
  id: string;
  companyId: string | null;
  venueId: string | null;
  type: ExportKind;
  parameters: unknown;
};

@Injectable()
export class ExportRendererService {
  constructor(private readonly products: ProductExportReadService) {}

  async renderProcessCard(content: {
    product: { name: string; technology?: string | null };
    ingredients?: Array<{
      id: string;
      name: string;
      amount: string;
      unit: string;
      netAmount: string;
      netUnit: string;
    }>;
    classicDetails?: {
      number?: string;
      source?: string;
      outputMassGrams?: string;
      protein?: string;
      fat?: string;
      carbohydrates?: string;
      calories?: string;
      ingredients?: Array<{
        id: string;
        grossGrams?: string;
        netGrams?: string;
      }>;
    };
    saleConditions?: {
      type: "manual" | "immediate" | "storage";
      text?: string;
      temperature?: string;
      hours?: string;
    };
    components: Array<{ productId?: string; name: string; amount: string; unit: string }>;
    garnishes?: Array<{ productId?: string; name: string; amount: string; unit: string }>;
    operations: Array<{
      name: string;
      description: string;
      inputs: Array<{
        id: string;
        name: string;
        amount: string;
        unit: string;
        source?: { kind: string; id: string };
      }>;
      outputs: Array<{ id: string; name: string; amount: string; unit: string }>;
      waste: Array<{ name: string; amount: string; unit: string }>;
    }>;
    output: { amount: string; unit: string } | null;
    finalOutputId?: string | null;
  }): Promise<Buffer> {
    const document = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    const result = new Promise<Buffer>((resolve, reject) => {
      document.on("data", (chunk: Buffer) => chunks.push(chunk));
      document.on("end", () => resolve(Buffer.concat(chunks)));
      document.on("error", reject);
    });
    drawText(document, content.product.name, 22, true);

    drawSectionHeading(document, "Исходное сырьё");
    drawProcessTable(document, content.components);
    if (content.garnishes?.length) {
      drawSectionHeading(document, "Гарниры");
      drawProcessTable(document, content.garnishes);
    }
    if (content.product.technology) {
      drawSectionHeading(document, "Краткая технология приготовления");
      drawText(document, content.product.technology, 11, false);
    }
    drawSectionHeading(document, "Технологический процесс");
    for (const [index, operation] of content.operations.entries()) {
      ensureSpace(document, 60);
      drawText(document, `${index + 1}. ${operation.name}`, 13, true);
      if (operation.description) drawText(document, operation.description, 11, false);
      for (const [label, rows] of [
        ["Вход", operation.inputs],
        ["Выход", operation.outputs],
        ["Отходы", operation.waste],
      ] as const) {
        if (!rows.length) continue;
        ensureSpace(document, 60);
        drawText(document, label, 11, true);
        drawProcessTable(document, rows);
      }
      for (const line of processEfficiencyLines(
        operation.inputs,
        operation.outputs,
        operation.waste,
      ))
        drawText(document, line, 10, false);
      document.moveDown(0.5);
    }
    const inputs = content.operations.flatMap((operation) => operation.inputs);
    const available = [
      ...(content.ingredients?.length
        ? content.ingredients.map((row) => ({
            id: row.id,
            name: row.name,
            amount: row.netAmount,
            unit: row.netUnit,
            kind: "ingredient",
          }))
        : [...content.components, ...(content.garnishes ?? [])]
            .filter((row) => row.productId)
            .map((row) => ({ ...row, kind: "ingredient", id: row.productId! }))),
      ...content.operations.flatMap((operation) =>
        operation.outputs.map((row) => ({ ...row, kind: "output" })),
      ),
    ];
    const remainders = available.flatMap((row) => {
      if (row.kind === "output" && row.id === content.finalOutputId) return [];
      const used = inputs
        .filter((input) => input.source?.kind === row.kind && input.source.id === row.id)
        .reduce(
          (sum, input) =>
            sum +
            (convertProcessAmount(Number(input.amount.replace(",", ".")), input.unit, row.unit) ??
              0),
          0,
        );
      const amount = Math.round((Number(row.amount.replace(",", ".")) - used) * 1000) / 1000;
      return Number.isFinite(amount) && amount > 0 ? [{ ...row, amount }] : [];
    });
    if (remainders.length) {
      drawSectionHeading(document, "Неиспользованные остатки");
      for (const row of remainders) {
        drawText(document, `${row.name} — ${row.amount} ${row.unit}`, 11, false);
      }
    }
    if (content.output) {
      drawSectionHeading(document, "Итоговый выход");
      drawText(document, `${content.output.amount} ${content.output.unit}`, 11, false);
    }
    if (content.saleConditions) {
      const conditions = content.saleConditions;
      drawSectionHeading(document, "Условия реализации");
      const text =
        conditions.type === "manual"
          ? (conditions.text ?? "")
          : conditions.type === "immediate"
            ? "Использовать сразу после приготовления"
            : `Хранить в закрытой пищевой ёмкости при ${conditions.temperature || "___"} °C не более ${conditions.hours || "___"} часов с момента приготовления`;
      drawText(document, text, 11, false);
    }
    document.end();
    return result;
  }

  async renderClassicProcessCard(
    content: Parameters<ExportRendererService["renderProcessCard"]>[0],
    organization: { company: string; venue: string },
  ): Promise<Buffer> {
    const details = content.classicDetails;
    const outputMass = content.output
      ? (massInGrams(content.output.amount, content.output.unit) ?? details?.outputMassGrams)
      : undefined;
    if (
      !details?.number?.trim() ||
      !details.source?.trim() ||
      !content.ingredients?.length ||
      !positiveMass(outputMass)
    ) {
      throw new BadRequestException(
        "Для классической карты укажите номер, источник рецептуры и массу готовой партии в редакторе карты.",
      );
    }
    const masses = new Map((details.ingredients ?? []).map((row) => [row.id, row]));
    const rows = content.ingredients.map((row) => {
      const manual = masses.get(row.id);
      const gross = massInGrams(row.amount, row.unit) ?? manual?.grossGrams;
      const net = massInGrams(row.netAmount, row.netUnit) ?? manual?.netGrams;
      if (!positiveMass(gross) || !positiveMass(net)) {
        throw new BadRequestException(
          `Укажите фактические массы брутто и нетто для «${row.name}» в редакторе карты.`,
        );
      }
      return [row.name, formatAmount(String(gross)), formatAmount(String(net)), "—"];
    });
    rows.push(["Итого выход", "—", "—", formatAmount(String(outputMass))]);
    const document = new PDFDocument({ size: "A4", margin: 48 });
    const chunks: Buffer[] = [];
    const result = new Promise<Buffer>((resolve, reject) => {
      document.on("data", (chunk: Buffer) => chunks.push(chunk));
      document.on("end", () => resolve(Buffer.concat(chunks)));
      document.on("error", reject);
    });
    drawText(document, organization.company, 12, true);
    drawText(document, organization.venue, 11, false);
    document.moveDown(0.7);
    drawText(document, "УТВЕРЖДАЮ", 11, true);
    drawText(document, "Должность __________________  Ф. И. О. __________________", 10, false);
    drawText(document, "Подпись __________________  Дата __________________", 10, false);
    document.moveDown(0.7);
    drawText(document, `Технологическая карта № ${details.number}`, 19, true);
    drawText(document, content.product.name, 15, true);
    drawText(document, `Источник рецептуры: ${details.source}`, 11, false);
    drawText(document, "Расчётная база — вся партия", 11, false);
    document.moveDown(0.6);
    drawClassicProcessTable(document, rows);
    drawClassicHeading(document, "Выход готового продукта");
    drawText(
      document,
      `${formatAmount(content.output!.amount)} ${content.output!.unit} · ${formatAmount(String(outputMass))} г`,
      11,
      false,
    );
    drawClassicHeading(document, "Технологический процесс");
    for (const [index, operation] of content.operations.entries()) {
      ensureSpace(document, 60);
      drawText(document, `${index + 1}. ${operation.name}`, 12, true);
      if (operation.description) drawText(document, operation.description, 11, false);
      for (const [label, flow] of [
        ["Вход", operation.inputs],
        ["Выход", operation.outputs],
        ["Отходы", operation.waste],
      ] as const) {
        if (flow.length)
          drawText(
            document,
            `${label}: ${flow.map((row) => `${row.name} — ${row.amount} ${row.unit}`).join(", ")}`,
            10,
            false,
          );
      }
      document.moveDown(0.4);
    }
    drawClassicHeading(document, "Условия реализации");
    const conditions = content.saleConditions;
    if (conditions) {
      drawText(
        document,
        conditions.type === "manual"
          ? (conditions.text ?? "")
          : conditions.type === "immediate"
            ? "Использовать сразу после приготовления"
            : `Хранить в закрытой пищевой ёмкости при ${conditions.temperature || "___"} °C не более ${conditions.hours || "___"} часов с момента приготовления`,
        11,
        false,
      );
    } else {
      drawText(document, "________________________________________", 11, false);
    }
    drawClassicHeading(document, "Пищевая ценность на 100 г");
    const nutrition = content.classicDetails;
    const field = (value: string | undefined, unit: string) =>
      value ? value + " " + unit : "______";
    drawText(
      document,
      [
        "Белки: " + field(nutrition?.protein, "г"),
        "Жиры: " + field(nutrition?.fat, "г"),
        "Углеводы: " + field(nutrition?.carbohydrates, "г"),
        "Калории: " + field(nutrition?.calories, "ккал"),
      ].join("  "),
      10,
      false,
    );
    ensureSpace(document, 130);
    drawClassicHeading(document, "Ответственные лица");
    for (const role of ["Составил", "Проверил"]) {
      drawText(document, role, 11, true);
      drawText(document, "Должность __________________  Ф. И. О. __________________", 10, false);
      drawText(document, "Подпись __________________  Дата __________________", 10, false);
      document.moveDown(0.5);
    }
    document.end();
    return result;
  }

  async render(request: ExportRenderRequest): Promise<RenderedExport> {
    const folder = await mkdtemp(join(tmpdir(), "indiebar-export-"));
    try {
      const parameters = request.parameters as ExportParameters;
      const path = join(folder, request.type === "SINGLE_PDF" ? "product.pdf" : "products.zip");
      const fileName = this.outputName(request.type, request.id);
      if (request.type === "COMPANY_CLOSURE_PDF_ZIP") {
        return await this.renderCompanyPdfArchive(request, parameters, folder, path, fileName);
      }
      if (request.type === "VENUE_BACKUP_ZIP" || request.type === "COMPANY_CLOSURE_BACKUP_ZIP")
        throw new Error("Этот формат выгрузки больше не поддерживается");
      if (!request.companyId || !request.venueId) throw new Error("Область выгрузки недоступна");
      const snapshot = await this.products.readSnapshot(
        { companyId: request.companyId, venueId: request.venueId },
        parameters.productIds,
        parameters.includeArchived === true,
      );

      if (request.type === "SINGLE_PDF") {
        await this.writePdf(path, snapshot.products[0]!, snapshot);
        const file = await stat(path);
        return {
          path,
          fileName,
          contentType: "application/pdf",
          size: BigInt(file.size),
          cleanup: () => rm(folder, { recursive: true, force: true }),
        };
      }

      const archive = new ZipArchive({ zlib: { level: 6 } });
      const output = createWriteStream(path, { flags: "wx" });
      archive.on("error", (error) => output.destroy(error));
      archive.pipe(output);
      const products =
        request.type === "VENUE_CLOSURE_PDF_ZIP"
          ? snapshot.products.filter(isRecipeProduct)
          : snapshot.products;
      for (const product of products) {
        const pdfPath = join(folder, `${String(product.id)}.pdf`);
        await this.writePdf(pdfPath, product, snapshot);
        archive.file(pdfPath, { name: productArchivePath(product) });
      }
      const outputFinished = finished(output);
      await archive.finalize();
      await outputFinished;
      const file = await stat(path);
      return {
        path,
        fileName,
        contentType: "application/zip",
        size: BigInt(file.size),
        cleanup: () => rm(folder, { recursive: true, force: true }),
      };
    } catch (error) {
      await rm(folder, { recursive: true, force: true });
      throw error;
    }
  }

  private async renderCompanyPdfArchive(
    request: ExportRenderRequest,
    parameters: ExportParameters,
    folder: string,
    path: string,
    fileName: string,
  ): Promise<RenderedExport> {
    if (!request.companyId || !Array.isArray(parameters.venueIds)) {
      throw new Error("Область выгрузки компании недоступна");
    }
    const venueIds = [...new Set(parameters.venueIds)];
    if (venueIds.some((id) => typeof id !== "string")) {
      throw new Error("Область выгрузки компании недоступна");
    }
    const archive = new ZipArchive({ zlib: { level: 6 } });
    const output = createWriteStream(path, { flags: "wx" });
    archive.on("error", (error) => output.destroy(error));
    archive.pipe(output);
    try {
      for (const venueId of venueIds) {
        const snapshot = await this.products.readSnapshot({
          companyId: request.companyId,
          venueId,
        });
        const venuePath = `venues/${slug(snapshot.venue.name)}-${venueId}`;
        const recipeProducts = snapshot.products.filter(isRecipeProduct);
        for (const product of recipeProducts) {
          const pdfPath = join(folder, `${venueId}-${String(product.id)}.pdf`);
          await this.writePdf(pdfPath, product, snapshot);
          archive.file(pdfPath, { name: `${venuePath}/${productArchivePath(product)}` });
        }
      }
      const outputFinished = finished(output);
      await archive.finalize();
      await outputFinished;
      const file = await stat(path);
      return {
        path,
        fileName,
        contentType: "application/zip",
        size: BigInt(file.size),
        cleanup: () => rm(folder, { recursive: true, force: true }),
      };
    } catch (error) {
      output.destroy(error instanceof Error ? error : undefined);
      throw error;
    }
  }

  private async writePdf(
    path: string,
    product: Record<string, unknown>,
    snapshot: ProductExportSnapshot,
  ) {
    const output = createWriteStream(path, { flags: "wx" });
    const document = new PDFDocument({ size: "A4", margin: 48 });
    document.pipe(output);
    const details = product as ProductRecord;
    drawText(document, String(product.name), 22, true);
    document.moveDown(0.35);
    const metadata = [productTypeLabel(details.type)];
    if (details.categories.length) metadata.push(...details.categories.map(({ label }) => label));
    if (details.preparation?.category) metadata.push(details.preparation.category);
    metadata.push(productStatusLabel(details));
    drawText(document, metadata.join(" · "), 10, false);

    drawSectionHeading(document, "Состав:");
    for (const [index, component] of details.components.entries()) {
      const unit = snapshot.dependencies.units.find((entry) => entry.id === component.unitId);
      drawText(
        document,
        `${component.product?.name ?? "Компонент"} — ${formatAmount(component.amount)} ${String(unit?.label ?? "")}`,
        11,
        false,
      );
      if (index < details.components.length - 1) drawRowDivider(document);
    }
    if (details.outputAmount && details.outputUnitId) {
      const unit = snapshot.dependencies.units.find((entry) => entry.id === details.outputUnitId);
      document.moveDown(0.5);
      drawText(
        document,
        `Фактический выход: ${formatAmount(details.outputAmount)} ${String(unit?.label ?? "")}`,
        11,
        false,
      );
    }
    if (details.cocktail && details.garnishes.length) {
      drawSectionHeading(document, "Гарнир:");
      drawText(
        document,
        details.garnishes
          .map(({ name, amount, unitId }) => {
            const unit = snapshot.dependencies.units.find((entry) => entry.id === unitId);
            return `${name ?? "Гарнир"} — ${formatAmount(amount)} ${unit?.label ?? ""}`;
          })
          .join(", "),
        11,
        false,
      );
    }
    if (details.cocktail?.glass || details.cocktail?.ice || details.cocktail?.preparationMethod) {
      drawSectionHeading(document, "Подача и приготовление:");
      if (details.cocktail.glass) drawDetailRow(document, "Посуда:", details.cocktail.glass);
      if (details.cocktail.ice) drawDetailRow(document, "Лёд:", details.cocktail.ice);
      if (details.cocktail.preparationMethod)
        drawDetailRow(document, "Метод:", details.cocktail.preparationMethod);
    }
    if (details.technology) {
      drawSectionHeading(document, "Технология приготовления:");
      drawText(document, details.technology, 11, false);
    }
    if (details.comment) {
      drawSectionHeading(document, "Комментарий:");
      drawText(document, details.comment, 11, false);
    }
    document.end();
    await finished(output);
  }

  private outputName(type: string, id: string): string {
    if (type === "SINGLE_PDF") return `tech-card-${id}.pdf`;
    if (type === "BATCH_PDF_ZIP" || type === "VENUE_CLOSURE_PDF_ZIP") return `tech-cards-${id}.zip`;
    if (type === "COMPANY_CLOSURE_PDF_ZIP") return `company-tech-cards-${id}.zip`;
    if (type === "VENUE_BACKUP_ZIP" || type === "COMPANY_CLOSURE_BACKUP_ZIP")
      return `unsupported-${id}.zip`;
    return `tech-cards-${id}.zip`;
  }
}

type ProductRecord = {
  id: string;
  name: string;
  type: string;
  technology: string | null;
  comment: string | null;
  outputAmount: string | null;
  outputUnitId: string | null;
  preparation: { category: string } | null;
  categories: Array<{ id: string; label: string }>;
  status: "ACTIVE" | "ARCHIVED";
  workflowStatus: "ACTIVE" | "IN_DEVELOPMENT" | null;
  cocktail: {
    glass: string | null;
    ice: string | null;
    preparationMethod: string | null;
    workflowStatus: "ACTIVE" | "IN_DEVELOPMENT";
  } | null;
  components: Array<{ amount: string; unitId: string; product: { name: string } | null }>;
  garnishes: Array<{ name: string | null; amount: string; unitId: string }>;
};

function productArchivePath(product: Record<string, unknown>): string {
  return `products/${String(product.id)}-${slug(String(product.name))}.pdf`;
}

function isRecipeProduct(product: Record<string, unknown>): boolean {
  return ["COCKTAIL", "PREPARATION", "GARNISH"].includes(String(product.type));
}

function slug(value: string): string {
  return (
    value
      .normalize("NFKD")
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-|-$/gu, "")
      .slice(0, 60) || "product"
  );
}

function productTypeLabel(value: string): string {
  return (
    { COCKTAIL: "Коктейль", PREPARATION: "Полуфабрикат", GARNISH: "Гарнир" }[value] ?? "Техкарта"
  );
}

function productStatusLabel(product: ProductRecord): string {
  if (product.status === "ARCHIVED") return "В архиве";
  return product.workflowStatus === "IN_DEVELOPMENT" ? "Проработка" : "Активен";
}

function formatAmount(value: string): string {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 6 }).format(amount)
    : value;
}

function positiveMass(value: string | number | undefined | null): value is string | number {
  return (
    value !== undefined &&
    value !== null &&
    value !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) > 0
  );
}

function massInGrams(amount: string, unit: string): number | null {
  const label = unit.trim().toLowerCase();
  const factor = label === "г" ? 1 : label === "кг" ? 1000 : null;
  return factor && positiveMass(amount) ? Math.round(Number(amount) * factor * 1000) / 1000 : null;
}

function drawClassicHeading(document: PDFKit.PDFDocument, value: string): void {
  ensureSpace(document, 48);
  document.moveDown(0.7);
  drawText(document, value, 12, true);
  document.moveDown(0.2);
}

function drawSectionHeading(document: PDFKit.PDFDocument, value: string): void {
  ensureSpace(document, 48);
  document.moveDown(0.7);
  const x = document.page.margins.left;
  const y = document.y;
  const width = document.page.width - document.page.margins.left - document.page.margins.right;
  document.roundedRect(x, y, width, 24, 4).fill("#f3f4f6");
  document.roundedRect(x + 8, y + 6, 3, 12, 1.5).fill("#10b981");
  document.x = x + 16;
  document.y = y + 5;
  drawText(document, value, 11, true);
  document.x = x;
  document.y = y + 31;
}

function drawDetailRow(document: PDFKit.PDFDocument, label: string, value: string): void {
  drawText(document, `${label} ${value}`, 11, false);
  document.moveDown(0.35);
}

function drawClassicProcessTable(document: PDFKit.PDFDocument, rows: string[][]): void {
  const left = document.page.margins.left;
  const width = document.page.width - left - document.page.margins.right;
  const widths = [width * 0.37, width * 0.18, width * 0.18, width * 0.27];
  const titles = ["Сырьё и продукты", "Брутто, г", "Нетто, г", "Масса готового продукта, г"];
  const drawRow = (values: string[], header: boolean, total = false) => {
    document.font(cyrillicFont).fontSize(10);
    const height = Math.max(
      24,
      ...values.map(
        (value, index) =>
          document.heightOfString(value, { width: widths[index]! - 12, lineGap: 3 }) + 10,
      ),
    );
    if (document.y + height > document.page.maxY()) {
      document.addPage();
      if (!header) drawRow(titles, true);
    }
    const y = document.y;
    document.rect(left, y, width, height).strokeColor("#000000").lineWidth(0.5).stroke();
    let x = left;
    for (const [index, value] of values.entries()) {
      document.x = x + 6;
      document.y = y + 5;
      drawText(document, value, 10, header || total, widths[index]! - 12);
      x += widths[index]!;
      if (index < values.length - 1)
        document
          .moveTo(x, y)
          .lineTo(x, y + height)
          .stroke();
    }
    document
      .strokeColor("#000000")
      .lineWidth(0.5)
      .moveTo(left, y + height)
      .lineTo(left + width, y + height)
      .stroke();
    document.x = left;
    document.y = y + height;
  };
  drawRow(titles, true);
  for (const [index, row] of rows.entries()) drawRow(row, false, index === rows.length - 1);
  document.moveDown(0.4);
}

function drawProcessTable(
  document: PDFKit.PDFDocument,
  rows: Array<{ name: string | null; amount: string; unit: string }>,
): void {
  if (!rows.length) return;
  const left = document.page.margins.left;
  const width = document.page.width - left - document.page.margins.right;
  const quantityWidth = 105;
  const nameWidth = width - quantityWidth;
  const header = () => {
    ensureSpace(document, 48);
    const y = document.y;
    document.rect(left, y, width, 22).fill("#f3f4f6");
    document.x = left + 6;
    document.y = y + 4;
    drawText(document, "Продукт", 10, true, nameWidth - 12);
    document.x = left + nameWidth + 6;
    document.y = y + 4;
    drawText(document, "Количество", 10, true, quantityWidth - 12);
    document.x = left;
    document.y = y + 22;
  };
  header();
  for (const row of rows) {
    const name = row.name ?? "Гарнир";
    const quantity = `${formatAmount(row.amount)} ${row.unit}`;
    document.font(cyrillicFont).fontSize(11);
    const height = Math.max(
      24,
      document.heightOfString(name, { width: nameWidth - 12, lineGap: 3 }) + 10,
      document.heightOfString(quantity, { width: quantityWidth - 12, lineGap: 3 }) + 10,
    );
    if (document.y + height > document.page.maxY()) {
      document.addPage();
      header();
    }
    const y = document.y;
    document.x = left + 6;
    document.y = y + 5;
    drawText(document, name, 11, false, nameWidth - 12);
    document.x = left + nameWidth + 6;
    document.y = y + 5;
    drawText(document, quantity, 11, false, quantityWidth - 12);
    document
      .strokeColor("#e5e7eb")
      .lineWidth(0.5)
      .moveTo(left, y + height)
      .lineTo(left + width, y + height)
      .stroke();
    document.x = left;
    document.y = y + height;
  }
  document.moveDown(0.4);
}

function drawRowDivider(document: PDFKit.PDFDocument): void {
  ensureSpace(document, 8);
  const x = document.page.margins.left;
  const width = document.page.width - document.page.margins.left - document.page.margins.right;
  const y = document.y + 3;
  document
    .strokeColor("#e5e7eb")
    .lineWidth(0.5)
    .moveTo(x, y)
    .lineTo(x + width, y)
    .stroke();
  document.y = y + 7;
  document.x = x;
}

function ensureSpace(document: PDFKit.PDFDocument, height: number): void {
  if (document.y + height > document.page.maxY()) document.addPage();
}

function drawText(
  document: PDFKit.PDFDocument,
  value: string,
  size: number,
  bold: boolean,
  textWidth?: number,
): void {
  const startX = document.x;
  const width = textWidth ?? document.page.width - startX - document.page.margins.right;
  const parts = value.split(/([\u0400-\u04ff\u0500-\u052f№]+)/u).filter(Boolean);
  for (const [index, part] of parts.entries()) {
    const isCyrillic = /[\u0400-\u052f№]/u.test(part);
    document.font(
      bold
        ? isCyrillic
          ? cyrillicBoldFont
          : latinBoldFont
        : isCyrillic
          ? cyrillicFont
          : latinFont,
    );
    document
      .fontSize(size)
      .fillColor("#000000")
      .text(part, {
        width,
        lineGap: 3,
        continued: index < parts.length - 1,
      });
  }
  document.x = startX;
}
