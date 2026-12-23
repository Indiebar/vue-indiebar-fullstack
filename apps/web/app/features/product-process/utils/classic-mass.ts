export function grams(amount: string, unit: string): number | null {
  const factor =
    unit.trim().toLowerCase() === "г" ? 1 : unit.trim().toLowerCase() === "кг" ? 1000 : null;
  const value = Number(amount.replace(",", "."));
  return factor && amount && Number.isFinite(value) && value > 0
    ? Math.round(value * factor * 1000) / 1000
    : null;
}
