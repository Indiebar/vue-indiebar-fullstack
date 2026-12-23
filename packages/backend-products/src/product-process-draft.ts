import type { ProductProcessDraft, ProductProcessFlowRow } from "./product.dto.js";

type RecordValue = Record<string, unknown>;

function record(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function legacyRows(value: string, operation: number, kind: string): ProductProcessFlowRow[] {
  return value
    .split("\n")
    .filter((line) => line.trim())
    .map((line, index) => {
      const separator = line.lastIndexOf(" — ");
      const quantity =
        separator < 0
          ? null
          : line
              .slice(separator + 3)
              .trim()
              .match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
      return {
        id: `legacy-${operation}-${kind}-${index}`,
        name: separator < 0 ? line.trim() : line.slice(0, separator).trim(),
        amount: quantity?.[1]?.replace(",", ".") ?? "",
        unit: quantity?.[2]?.trim() ?? "",
      };
    });
}

// Старые карты хранили строки. Идентификаторы строк стабильны при повторном чтении.
export function normalizeProcessDraft(value: unknown): unknown {
  if (!record(value) || !Array.isArray(value.operations)) return value;
  return {
    ...value,
    operations: value.operations.map((operation: unknown, index: number) => {
      if (!record(operation)) return operation;
      const normalize = (kind: "inputs" | "outputs" | "waste") =>
        typeof operation[kind] === "string"
          ? legacyRows(operation[kind] as string, index, kind)
          : Array.isArray(operation[kind])
            ? operation[kind]
            : [];
      return {
        ...operation,
        inputs: normalize("inputs"),
        outputs: normalize("outputs"),
        waste: normalize("waste"),
      };
    }),
  };
}

export function parseProcessDraft(value: unknown): ProductProcessDraft | null {
  const normalized = normalizeProcessDraft(value);
  if (
    !record(normalized) ||
    !Array.isArray(normalized.operations) ||
    normalized.operations.length > 100
  )
    return null;
  if (
    normalized.stationAcknowledgement !== undefined &&
    (typeof normalized.stationAcknowledgement !== "string" ||
      normalized.stationAcknowledgement.length > 100000)
  )
    return null;
  const outputIds = new Set<string>();
  const rowIds = new Set<string>();
  const validText = (text: unknown, max: number): text is string =>
    typeof text === "string" && text.length <= max;
  const validRow = (row: unknown, input: boolean): row is ProductProcessFlowRow => {
    if (
      !record(row) ||
      !validText(row.id, 100) ||
      !row.id ||
      rowIds.has(row.id) ||
      !validText(row.name, 200) ||
      !row.name.trim() ||
      !validText(row.amount, 32) ||
      !validText(row.unit, 64)
    )
      return false;
    // Старые описательные строки могут не содержать замеров.
    if (
      row.amount &&
      (!/^\d{1,9}(\.\d{1,3})?$/.test(row.amount) || Number(row.amount) <= 0 || !row.unit.trim())
    )
      return false;
    if (
      row.source !== undefined &&
      (!input ||
        !record(row.source) ||
        !["ingredient", "output"].includes(String(row.source.kind)) ||
        !validText(row.source.id, 100) ||
        !row.source.id ||
        (row.source.kind === "output" && !outputIds.has(row.source.id)))
    )
      return false;
    rowIds.add(row.id);
    return true;
  };
  for (const operation of normalized.operations) {
    if (
      !record(operation) ||
      !validText(operation.name, 200) ||
      !operation.name.trim() ||
      !validText(operation.description, 10000)
    )
      return null;
    for (const kind of ["inputs", "outputs", "waste"] as const) {
      const rows = operation[kind];
      if (
        !Array.isArray(rows) ||
        rows.length > 200 ||
        !rows.every((row) => validRow(row, kind === "inputs"))
      )
        return null;
    }
    for (const row of operation.outputs as ProductProcessFlowRow[]) outputIds.add(row.id);
  }
  if (normalized.ingredients !== undefined) {
    if (!Array.isArray(normalized.ingredients) || normalized.ingredients.length > 200) return null;
    const ids = new Set<string>();
    for (const item of normalized.ingredients) {
      if (
        !record(item) ||
        !validText(item.id, 100) ||
        !item.id ||
        ids.has(item.id) ||
        !validText(item.name, 200) ||
        !item.name.trim() ||
        !validText(item.amount, 32) ||
        !validText(item.netAmount, 32) ||
        !validText(item.unit, 64) ||
        !validText(item.netUnit, 64) ||
        !/^\d{1,9}(\.\d{1,3})?$/.test(item.amount) ||
        Number(item.amount) <= 0 ||
        !/^\d{1,9}(\.\d{1,3})?$/.test(item.netAmount) ||
        Number(item.netAmount) <= 0 ||
        !["г", "кг", "мл", "л", "шт.", "шт"].includes(item.unit.toLowerCase()) ||
        !["г", "кг", "мл", "л", "шт.", "шт"].includes(item.netUnit.toLowerCase())
      )
        return null;
      const kind = (unit: string) =>
        ["г", "кг"].includes(unit.toLowerCase())
          ? "mass"
          : ["мл", "л"].includes(unit.toLowerCase())
            ? "volume"
            : "count";
      if (kind(item.unit) !== kind(item.netUnit)) return null;
      const base = (amount: string, unit: string) =>
        Number(amount) * (["кг", "л"].includes(unit.toLowerCase()) ? 1000 : 1);
      if (base(item.netAmount, item.netUnit) > base(item.amount, item.unit)) return null;
      ids.add(item.id);
    }
  }
  const classic = normalized.classicDetails;
  if (classic !== undefined) {
    if (!record(classic)) return null;
    const optionalText = (value: unknown, limit: number) =>
      value === undefined || validText(value, limit);
    const mass = (value: unknown) =>
      value === undefined ||
      value === "" ||
      (typeof value === "string" && /^\d{1,9}(\.\d{1,3})?$/.test(value) && Number(value) > 0);
    if (
      !optionalText(classic.number, 100) ||
      !optionalText(classic.source, 1000) ||
      !mass(classic.outputMassGrams) ||
      ![classic.protein, classic.fat, classic.carbohydrates, classic.calories].every(
        (value) =>
          value === undefined ||
          value === "" ||
          (typeof value === "string" && /^\d{1,9}(\.\d{1,3})?$/.test(value)),
      )
    )
      return null;
    if (classic.ingredients !== undefined) {
      if (!Array.isArray(classic.ingredients) || classic.ingredients.length > 200) return null;
      const ids = new Set<string>();
      for (const row of classic.ingredients) {
        if (
          !record(row) ||
          !validText(row.id, 100) ||
          !row.id ||
          ids.has(row.id) ||
          !mass(row.grossGrams) ||
          !mass(row.netGrams)
        )
          return null;
        ids.add(row.id);
      }
    }
  }
  const conditions = normalized.saleConditions;
  if (conditions !== undefined) {
    if (
      !record(conditions) ||
      !["manual", "immediate", "storage"].includes(String(conditions.type))
    )
      return null;
    if (
      conditions.type === "manual" &&
      (!validText(conditions.text, 10000) || !conditions.text.trim())
    )
      return null;
    if (conditions.type === "storage") {
      if (
        conditions.temperature !== undefined &&
        (!validText(conditions.temperature, 20) ||
          (conditions.temperature !== "" &&
            !/^-?\d{1,4}(\.\d{1,3})?$/.test(conditions.temperature)))
      )
        return null;
      if (
        conditions.hours !== undefined &&
        (!validText(conditions.hours, 20) ||
          (conditions.hours !== "" &&
            (!/^\d{1,6}(\.\d{1,3})?$/.test(conditions.hours) || Number(conditions.hours) <= 0)))
      )
        return null;
    }
  }
  const output = normalized.output;
  if (
    output !== null &&
    (!record(output) ||
      !validText(output.amount, 32) ||
      !/^\d{1,9}(\.\d{1,3})?$/.test(output.amount) ||
      Number(output.amount) <= 0 ||
      !validText(output.unit, 64) ||
      !output.unit.trim())
  )
    return null;
  if (
    normalized.finalOutputId != null &&
    (!validText(normalized.finalOutputId, 100) || !outputIds.has(normalized.finalOutputId))
  )
    return null;
  return normalized as ProductProcessDraft;
}
