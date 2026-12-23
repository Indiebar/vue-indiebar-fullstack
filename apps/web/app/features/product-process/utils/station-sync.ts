import { baseAmount, unitFactor } from "./balance";
import type { ProcessDraft } from "../types";

export function stationFingerprint(
  draft: ProcessDraft,
  rows: Array<{ id: string; amount: string; unit: string }>,
  output?: { amount: string; unit: string } | null,
): string {
  const normalize = (items: Array<{ id: string; amount: string; unit: string }>) =>
    items
      .map((item) => {
        const factor = unitFactor(item.unit);
        return [
          item.id,
          factor?.kind ?? item.unit,
          factor ? baseAmount(item.amount, item.unit) : item.amount,
        ];
      })
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const normalizeOutput = (value: { amount: string; unit: string } | null | undefined) => {
    if (!value) return null;
    const factor = unitFactor(value.unit);
    return [
      factor?.kind ?? value.unit,
      factor ? baseAmount(value.amount, value.unit) : value.amount,
    ];
  };
  return JSON.stringify([
    normalize(draft.ingredients ?? []),
    normalize(rows),
    normalizeOutput(draft.output),
    normalizeOutput(output),
  ]);
}

export function stationChanges(
  draft: ProcessDraft,
  rows: Array<{ id: string; amount: string; unit: string }>,
  units: Array<{ id: string; label: string }>,
) {
  return rows.flatMap((row) => {
    const ingredient = draft.ingredients?.find((item) => item.id === row.id);
    if (!ingredient || unitFactor(ingredient.unit)?.kind !== "mass") return [];
    const mass = baseAmount(ingredient.amount, ingredient.unit);
    const current =
      unitFactor(row.unit)?.kind === "mass" ? baseAmount(row.amount, row.unit) : undefined;
    if (mass === undefined || (current !== undefined && Math.abs(mass - current) < 0.000001))
      return [];
    const currentUnit = unitFactor(row.unit);
    let unit =
      currentUnit?.kind === "mass"
        ? units.find((item) => item.label === row.unit)
        : units.find((item) => item.label === ingredient.unit);
    let factor = unit && unitFactor(unit.label);
    if (
      factor &&
      Math.abs((mass / factor.factor) * 1000 - Math.round((mass / factor.factor) * 1000)) > 0.000001
    ) {
      unit = units.find((item) => item.label === ingredient.unit);
      factor = unit && unitFactor(unit.label);
    }
    if (!unit || !factor) return [];
    return [{ id: row.id, amount: String(mass / factor.factor), unitId: unit.id }];
  });
}

export function stationDifferenceNames(
  draft: ProcessDraft,
  rows: Array<{ id: string; name: string; amount: string; unit: string }>,
): string[] {
  const differs = (a: { amount: string; unit: string }, b: { amount: string; unit: string }) => {
    const first = unitFactor(a.unit);
    const second = unitFactor(b.unit);
    if (!first || !second || first.kind !== second.kind)
      return a.unit !== b.unit || a.amount !== b.amount;
    return (
      Math.abs((baseAmount(a.amount, a.unit) ?? 0) - (baseAmount(b.amount, b.unit) ?? 0)) > 0.000001
    );
  };
  return [
    ...rows
      .filter((row) => {
        const ingredient = draft.ingredients?.find((item) => item.id === row.id);
        return !ingredient || differs(ingredient, row);
      })
      .map((row) => row.name),
    ...(draft.ingredients ?? [])
      .filter((item) => !rows.some((row) => row.id === item.id))
      .map((item) => item.name),
  ];
}
