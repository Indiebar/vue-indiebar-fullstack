type Composition = {
  outputAmount: unknown;
  outputUnitId: string | null;
  parentComponents: Array<{ componentProductId: string; unitId: string; amount: unknown }>;
};
type NextComposition = {
  output?: { amount: number; unitId: string };
  components: Array<{ productId: string; unitId: string; amount: number }>;
};

export function recipeCompositionChanged(current: Composition, next: NextComposition) {
  return (
    (current.outputAmount == null ? undefined : Number(current.outputAmount)) !==
      next.output?.amount ||
    (current.outputUnitId ?? undefined) !== next.output?.unitId ||
    current.parentComponents.length !== next.components.length ||
    current.parentComponents.some(
      (row, index) =>
        row.componentProductId !== next.components[index]?.productId ||
        row.unitId !== next.components[index]?.unitId ||
        Number(row.amount) !== next.components[index]?.amount,
    )
  );
}
