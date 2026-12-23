import type { FlowRow, ProcessOperation } from "../types";

const factors: Record<string, { kind: string; factor: number; unit: string }> = {
  г: { kind: "mass", factor: 1, unit: "г" },
  "шт.": { kind: "count", factor: 1, unit: "шт." },
  шт: { kind: "count", factor: 1, unit: "шт." },
  кг: { kind: "mass", factor: 1000, unit: "г" },
  мл: { kind: "volume", factor: 1, unit: "мл" },
  л: { kind: "volume", factor: 1000, unit: "мл" },
};
export const processUnitLabels = ["г", "кг"];
export function unitFactor(unit: string) {
  return factors[unit.trim().toLowerCase()];
}
export function baseAmount(amount: string, unit: string): number | undefined {
  const factor = unitFactor(unit);
  const number = Number(amount.replace(",", "."));
  return factor && amount.trim() && Number.isFinite(number) ? number * factor.factor : undefined;
}
export function balanceRows(
  inputs: Array<Pick<FlowRow, "amount" | "unit">>,
  outputs: Array<Pick<FlowRow, "amount" | "unit">>,
  waste: Array<Pick<FlowRow, "amount" | "unit">>,
): string[] {
  const rows = [...inputs, ...outputs, ...waste];
  if (
    !inputs.length ||
    !outputs.length ||
    rows.some(
      (row) => !row.amount || !row.unit || !Number.isFinite(Number(row.amount.replace(",", "."))),
    )
  )
    return ["Баланс — недостаточно данных"];
  const format = (n: number) => n.toLocaleString("ru-RU", { maximumFractionDigits: 3 });
  const result: string[] = [];
  for (const kind of ["mass", "volume", "count"]) {
    const matches = (row: (typeof rows)[number]) => unitFactor(row.unit)?.kind === kind;
    if (!rows.some(matches)) continue;
    const sum = (items: typeof rows) =>
      items.filter(matches).reduce((n, row) => n + (baseAmount(row.amount, row.unit) ?? 0), 0);
    const input = sum(inputs),
      output = sum(outputs),
      discarded = sum(waste);
    const unit = kind === "mass" ? "г" : kind === "volume" ? "мл" : "шт.";
    result.push(
      `Закладка — ${format(input)} ${unit}`,
      `Выход — ${format(output)} ${unit}${input ? ` (${format((output / input) * 100)}%)` : ""}`,
      `Отходы — ${format(discarded)} ${unit}${input ? ` (${format((discarded / input) * 100)}%)` : ""}`,
    );
    if (
      rows.some((row) => !unitFactor(row.unit)) ||
      !inputs.some(matches) ||
      !outputs.some(matches)
    )
      result.push(`Баланс ${unit} — неопределён`);
    else {
      const diff = Math.round((input - output - discarded) * 1000) / 1000;
      result.push(
        `${diff < 0 ? "Расхождение" : "Потери"} — ${format(Math.abs(diff))} ${unit}${input ? ` (${format((Math.abs(diff) / input) * 100)}%)` : ""}`,
      );
    }
  }
  if (rows.some((row) => !unitFactor(row.unit))) result.push("Другие единицы не суммируются");
  return result;
}
export function balance(operation: ProcessOperation): string[] {
  return balanceRows(operation.inputs, operation.outputs, operation.waste);
}

export function operationEfficiency(operation: ProcessOperation): {
  percentages: string[];
  notice?: string;
} {
  const populated = (row: FlowRow) => Boolean(row.name || row.amount || row.source);
  const inputs = operation.inputs.filter(populated);
  const outputs = operation.outputs.filter(populated);
  const waste = operation.waste.filter(populated);
  const rows = [...inputs, ...outputs, ...waste];
  if (
    !inputs.length ||
    !outputs.length ||
    rows.some(
      (row) =>
        !row.name ||
        !row.unit ||
        !row.amount ||
        !Number.isFinite(Number(row.amount.replace(",", "."))) ||
        Number(row.amount.replace(",", ".")) <= 0,
    )
  )
    return { percentages: [] };
  const kind = unitFactor(rows[0]!.unit)?.kind;
  if (!kind || rows.some((row) => unitFactor(row.unit)?.kind !== kind)) {
    return {
      percentages: [],
      notice: "Проценты не рассчитаны — нужны сопоставимые единицы измерения или плотность.",
    };
  }
  const sum = (items: FlowRow[]) =>
    items.reduce((total, row) => total + (baseAmount(row.amount, row.unit) ?? 0), 0);
  const input = sum(inputs);
  if (!input) return { percentages: [] };
  const output = sum(outputs),
    discarded = sum(waste);
  const difference = Math.round((input - output - discarded) * 1000) / 1000;
  const percent = (value: number) =>
    `${((value / input) * 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 })}%`;
  if (difference < 0)
    return { percentages: [], notice: "Выход и отходы превышают закладку. Проверьте количества." };
  if (!discarded && !difference) return { percentages: [] };
  return {
    percentages: [
      `Выход: ${percent(output)}`,
      `Отходы: ${percent(discarded)}`,
      `Потери: ${percent(difference)}`,
    ],
  };
}
