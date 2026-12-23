type Source = { kind: "ingredient" | "output"; id: string };
type Row = {
  id: string;
  name: string;
  amount: string;
  unit: string;
  source?: Source;
  needsReview?: boolean;
};
type Ingredient = { id: string; name: string; netAmount: string; netUnit: string };
type Draft = {
  ingredients?: Ingredient[];
  operations: Array<{ inputs: Row[]; outputs: Row[]; waste: Row[] }>;
  output: { amount: string; unit: string } | null;
  finalOutputId?: string | null;
  reviewOrigin?: "station" | "process" | "both";
};

export function removeProcessSources(
  draft: Draft,
  removed: Set<string>,
  origin: "station" | "process",
  missingOutputs: Set<string> = new Set(),
) {
  const outputs = new Set<string>(missingOutputs);
  const removedSource = (source?: Source) =>
    Boolean(
      source && (source.kind === "ingredient" ? removed.has(source.id) : outputs.has(source.id)),
    );
  draft.operations = draft.operations.filter((operation) => {
    const original = operation.inputs.length;
    operation.inputs = operation.inputs.filter((row) => !removedSource(row.source));
    if (original && !operation.inputs.length) {
      operation.outputs.forEach((row) => outputs.add(row.id));
      return false;
    }
    return true;
  });
  if (draft.finalOutputId && outputs.has(draft.finalOutputId)) {
    draft.finalOutputId = null;
    draft.output = null;
  }
  draft.reviewOrigin = draft.reviewOrigin && draft.reviewOrigin !== origin ? "both" : origin;
}

export function updateProcessInputs(draft: Draft, id: string, amount: string, unit: string) {
  const rows = draft.operations
    .flatMap((operation) => operation.inputs)
    .filter((row) => row.source?.kind === "ingredient" && row.source.id === id);
  if (rows.length === 1) {
    rows[0]!.amount = amount;
    rows[0]!.unit = unit;
    rows[0]!.needsReview = false;
  } else if (rows.length > 1) {
    rows.forEach((row) => {
      row.needsReview = true;
    });
  }
}

// Удаляем только ссылки с отсутствующим идентификатором. Независимые текстовые строки сохраняем.
export function removeOrphanProcessSources(draft: Draft): boolean {
  if (!draft.ingredients) return false;
  const ingredients = new Set(draft.ingredients.map((row) => row.id));
  const outputs = new Set(
    draft.operations.flatMap((operation) => operation.outputs.map((row) => row.id)),
  );
  const missingIngredients = new Set<string>();
  const missingOutputs = new Set<string>();
  for (const operation of draft.operations) {
    for (const input of operation.inputs) {
      if (input.source?.kind === "ingredient" && !ingredients.has(input.source.id))
        missingIngredients.add(input.source.id);
      if (input.source?.kind === "output" && !outputs.has(input.source.id))
        missingOutputs.add(input.source.id);
    }
  }
  if (!missingIngredients.size && !missingOutputs.size) return false;
  removeProcessSources(draft, missingIngredients, "station", missingOutputs);
  return true;
}

// Текстовые входы старых карт связываем только при единственном точном совпадении.
export function linkLegacyProcessSources(draft: Draft) {
  const sources: Array<Source & { name: string }> = (draft.ingredients ?? []).map((row) => ({
    kind: "ingredient",
    id: row.id,
    name: row.name,
  }));
  const normalize = (name: string) => name.trim().toLocaleLowerCase("ru").replace(/\s+/g, " ");
  for (const operation of draft.operations) {
    for (const input of operation.inputs) {
      if (input.source || !input.id.startsWith("legacy-")) continue;
      const matches = sources.filter((source) => normalize(source.name) === normalize(input.name));
      if (matches.length === 1) input.source = { kind: matches[0]!.kind, id: matches[0]!.id };
    }
    sources.push(
      ...operation.outputs.map((row) => ({ kind: "output" as const, id: row.id, name: row.name })),
    );
  }
}
