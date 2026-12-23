const units: Record<string, { kind: string; factor: number; unit: string }> = {
  г: { kind: "mass", factor: 1, unit: "г" },
  "шт.": { kind: "count", factor: 1, unit: "шт." },
  шт: { kind: "count", factor: 1, unit: "шт." },
  кг: { kind: "mass", factor: 1000, unit: "г" },
  мл: { kind: "volume", factor: 1, unit: "мл" },
  л: { kind: "volume", factor: 1000, unit: "мл" },
};

export function convertProcessAmount(amount: number, from: string, to: string): number | null {
  if (from === to) return amount;
  const source = units[from.trim().toLowerCase()];
  const target = units[to.trim().toLowerCase()];
  return source && target && source.kind === target.kind
    ? (amount * source.factor) / target.factor
    : null;
}

export function processStationFingerprint(
  draft: {
    ingredients?: Array<{ id: string; amount: string; unit: string }>;
    output: { amount: string; unit: string } | null;
  },
  rows: Array<{ id: string; amount: string; unit: string }>,
  output: { amount: string; unit: string } | null,
): string {
  const normalize = (items: typeof rows) =>
    items
      .map((item) => {
        const factor = units[item.unit.trim().toLowerCase()];
        const amount = Number(item.amount.replace(",", "."));
        return [
          item.id,
          factor?.kind ?? item.unit,
          factor && item.amount.trim() && Number.isFinite(amount)
            ? amount * factor.factor
            : item.amount,
        ];
      })
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const normalizeOutput = (value: typeof output) => {
    if (!value) return null;
    const factor = units[value.unit.trim().toLowerCase()];
    const amount = Number(value.amount.replace(",", "."));
    return [
      factor?.kind ?? value.unit,
      factor && value.amount.trim() && Number.isFinite(amount)
        ? amount * factor.factor
        : value.amount,
    ];
  };
  return JSON.stringify([
    normalize(draft.ingredients ?? []),
    normalize(rows),
    normalizeOutput(draft.output),
    normalizeOutput(output),
  ]);
}

type Row = { amount: string; unit: string };

export function processEfficiencyLines(inputs: Row[], outputs: Row[], waste: Row[]): string[] {
  const rows = [...inputs, ...outputs, ...waste].filter((row) => row.amount || row.unit);
  if (
    !inputs.length ||
    !outputs.length ||
    rows.some(
      (row) =>
        !row.amount ||
        !row.unit ||
        !Number.isFinite(Number(row.amount.replace(",", "."))) ||
        Number(row.amount.replace(",", ".")) <= 0,
    )
  )
    return [];
  const kind = units[rows[0]!.unit.trim().toLowerCase()]?.kind;
  if (!kind || rows.some((row) => units[row.unit.trim().toLowerCase()]?.kind !== kind))
    return ["Проценты не рассчитаны — нужны сопоставимые единицы измерения или плотность."];
  const sum = (items: Row[]) =>
    items.reduce(
      (total, row) =>
        total + Number(row.amount.replace(",", ".")) * units[row.unit.trim().toLowerCase()]!.factor,
      0,
    );
  const input = sum(inputs);
  if (!input) return [];
  const output = sum(outputs);
  const discarded = sum(waste);
  const difference = Math.round((input - output - discarded) * 1000) / 1000;
  if (difference < 0) return ["Выход и отходы превышают закладку. Проверьте количества."];
  if (!discarded && !difference) return [];
  const percent = (n: number) =>
    ((n / input) * 100).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + "%";
  return [
    `Выход ${percent(output)}`,
    `Отходы ${percent(discarded)}`,
    `Потери ${percent(difference)}`,
  ];
}
