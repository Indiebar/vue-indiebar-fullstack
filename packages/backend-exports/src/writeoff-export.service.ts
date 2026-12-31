import { createRequire } from "node:module";
import { Injectable } from "@nestjs/common";
import PDFDocument from "pdfkit";
import { WriteoffsService, type WriteoffContext } from "@indiebar/backend-products";

const require = createRequire(import.meta.url);
const fonts = {
  latinRegular: require.resolve("@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff"),
  latinBold: require.resolve("@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff"),
  cyrillicRegular:
    require.resolve("@fontsource/noto-sans/files/noto-sans-cyrillic-400-normal.woff"),
  cyrillicBold: require.resolve("@fontsource/noto-sans/files/noto-sans-cyrillic-700-normal.woff"),
};

const reasonLabels: Record<string, string> = {
  EXPIRATION: "Истёк срок годности",
  SPOILAGE: "Порча / нарушение хранения",
  SPILLAGE: "Пролив / просыпание",
  DAMAGE: "Бой / повреждение упаковки",
  PREPARATION_ERROR: "Ошибка приготовления",
  GUEST_RETURN: "Возврат гостя / претензия",
  RECIPE_DEVELOPMENT: "Проработка рецептуры",
  TASTING: "Дегустация / контроль качества",
  STAFF_TRAINING: "Обучение сотрудников",
  COMPLIMENTARY: "Угощение / комплимент",
  INTERNAL_USE: "Внутреннее потребление",
  INVENTORY_SHORTAGE: "Недостача при инвентаризации",
  OTHER: "Другое",
};

const typeLabels: Record<string, string> = {
  INGREDIENT: "Ингредиент",
  PREPARATION: "Полуфабрикат",
  GARNISH: "Гарнир",
  COCKTAIL: "Коктейль",
};

@Injectable()
export class WriteoffExportService {
  constructor(private readonly writeoffs: WriteoffsService) {}

  async render(context: WriteoffContext, venueName: string, from: string, to: string) {
    const rows = await this.writeoffs.getRangeForExport(context, from, to);
    const timeZone = await this.writeoffs.getVenueTimeZone(context);
    const periodLabel = `${formatCalendarDate(from)} — ${formatCalendarDate(to)}`;
    const fileName = `spisaniya-${from}-po-${to}.pdf`;
    return {
      fileName,
      contentType: "application/pdf",
      buffer: await renderPdf(venueName, periodLabel, timeZone, rows),
    };
  }
}

type WriteoffExportRow = Awaited<ReturnType<WriteoffsService["getRangeForExport"]>>[number];
type FontWeight = "regular" | "bold";
type TextRun = { text: string; font: string };

async function renderPdf(
  venueName: string,
  periodLabel: string,
  timeZone: string,
  rows: WriteoffExportRow[],
) {
  const document = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: 32,
    bufferPages: false,
    info: { Title: `Журнал списаний · ${periodLabel}`, Author: "IndieBar" },
  });
  const chunks: Buffer[] = [];
  const complete = new Promise<Buffer>((resolve, reject) => {
    document.on("data", (chunk: Buffer) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);
  });
  const left = document.page.margins.left;
  const contentWidth = document.page.width - left - document.page.margins.right;
  const bottom = document.page.height - document.page.margins.bottom;
  const headers = [
    "Продукт",
    "Тип",
    "Категория",
    "Дата и время",
    "Причина и комментарий",
    "Кол-во",
    "Ед. изм.",
  ];
  const widths = [120, 74, 84, 96, 250, 70, contentWidth - 694];

  const drawHeading = () => {
    drawText(document, "Журнал списаний", left, 30, contentWidth, 16, "bold", "#111827");
    drawText(document, venueName, left, 53, contentWidth, 9, "regular", "#374151");
    drawText(document, periodLabel, left, 67, contentWidth, 9, "regular", "#6b7280");
    document.y = 90;
  };
  const drawHeader = () => {
    const rowY = document.y;
    const height = drawTableRow(document, headers, widths, left, rowY, {
      header: true,
    });
    document.y = rowY + height;
  };

  drawHeading();
  drawHeader();
  for (const [index, item] of rows.entries()) {
    const dateTime = new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone,
    }).format(item.createdAt);
    const reason = reasonLabels[item.reason] ?? "Другое";
    const values = [
      item.productName,
      typeLabels[item.productType] ?? item.productType,
      item.categoryName ?? "Не указана",
      dateTime,
      item.comment?.trim() ? `${reason}\n${item.comment.trim()}` : reason,
      item.quantity,
      item.unitLabel,
    ];
    const lineHeights = values.map((value, cellIndex) => {
      const fontSize = cellIndex === 4 ? 8 : 8.5;
      return wrapText(document, value, widths[cellIndex]! - 16, fontSize).length * fontSize * 1.3;
    });
    const rowHeight = Math.max(27, ...lineHeights.map((height) => height + 12));
    if (document.y + rowHeight > bottom) {
      document.addPage();
      drawHeading();
      drawHeader();
    }
    const rowY = document.y;
    const height = drawTableRow(document, values, widths, left, rowY, {
      rowHeight,
      alternate: index % 2 === 1,
    });
    document.y = rowY + height;
  }
  if (!rows.length) {
    drawText(
      document,
      "За выбранный период списаний нет.",
      left,
      document.y + 14,
      contentWidth,
      9,
      "regular",
      "#6b7280",
    );
  }
  document.end();
  return complete;
}

function drawTableRow(
  document: PDFKit.PDFDocument,
  values: string[],
  widths: number[],
  startX: number,
  y: number,
  options: { header?: boolean; alternate?: boolean; rowHeight?: number },
) {
  const header = options.header ?? false;
  const fontSize = header ? 8 : 8.5;
  const lineHeight = fontSize * 1.3;
  const contentLines = values.map((value, index) =>
    wrapText(document, value, widths[index]! - 16, index === 4 && !header ? 8 : fontSize),
  );
  const height =
    options.rowHeight ??
    Math.max(26, ...contentLines.map((lines) => lines.length * lineHeight + 10));
  if (header) {
    document
      .rect(
        startX,
        y,
        widths.reduce((sum, width) => sum + width, 0),
        height,
      )
      .fill("#f3f4f6");
  } else if (options.alternate) {
    document
      .rect(
        startX,
        y,
        widths.reduce((sum, width) => sum + width, 0),
        height,
      )
      .fill("#f9fafb");
  }
  let x = startX;
  values.forEach((value, index) => {
    const weight: FontWeight = header || (!header && index === 0) ? "bold" : "regular";
    drawWrappedText(
      document,
      value,
      x + 8,
      y + 5,
      widths[index]! - 16,
      index === 4 && !header ? 8 : fontSize,
      weight,
      header ? "#111827" : "#1f2937",
    );
    x += widths[index]!;
  });
  document
    .moveTo(startX, y + height)
    .lineTo(x, y + height)
    .lineWidth(0.5)
    .strokeColor("#d1d5db")
    .stroke();
  return height;
}

function drawText(
  document: PDFKit.PDFDocument,
  value: string,
  x: number,
  y: number,
  width: number,
  fontSize: number,
  weight: FontWeight,
  color: string,
) {
  drawWrappedText(document, value, x, y, width, fontSize, weight, color);
}

function drawWrappedText(
  document: PDFKit.PDFDocument,
  value: string,
  x: number,
  y: number,
  width: number,
  fontSize: number,
  weight: FontWeight,
  color: string,
) {
  const lines = wrapText(document, value, width, fontSize);
  for (const [lineIndex, line] of lines.entries()) {
    let lineX = x;
    for (const run of textRuns(line, weight)) {
      document.font(run.font).fontSize(fontSize).fillColor(color);
      document.text(run.text, lineX, y + lineIndex * fontSize * 1.3, { lineBreak: false });
      lineX += document.widthOfString(run.text);
    }
  }
}

function wrapText(document: PDFKit.PDFDocument, value: string, width: number, fontSize: number) {
  const lines: string[] = [];
  for (const paragraph of value.split("\n")) {
    const words = paragraph.trim().split(/\s+/u).filter(Boolean);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (textWidth(document, candidate, fontSize) <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      if (textWidth(document, word, fontSize) <= width) {
        line = word;
        continue;
      }
      let fragment = "";
      for (const character of word) {
        const next = fragment + character;
        if (fragment && textWidth(document, next, fontSize) > width) {
          lines.push(fragment);
          fragment = character;
        } else {
          fragment = next;
        }
      }
      line = fragment;
    }
    if (line || !words.length) lines.push(line);
  }
  return lines.length ? lines : [""];
}

function textWidth(document: PDFKit.PDFDocument, value: string, fontSize: number) {
  return textRuns(value, "regular").reduce((width, run) => {
    document.font(run.font).fontSize(fontSize);
    return width + document.widthOfString(run.text);
  }, 0);
}

function textRuns(value: string, weight: FontWeight): TextRun[] {
  const runs: TextRun[] = [];
  for (const character of value) {
    const script = /\p{Script=Cyrillic}/u.test(character) ? "cyrillic" : "latin";
    const font = fonts[`${script}${weight === "bold" ? "Bold" : "Regular"}` as keyof typeof fonts];
    const previous = runs.at(-1);
    if (previous?.font === font) previous.text += character;
    else runs.push({ text: character, font });
  }
  return runs;
}

function formatCalendarDate(value: string) {
  const [, year, month, day] = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value)!;
  return `${day}.${month}.${year}`;
}
