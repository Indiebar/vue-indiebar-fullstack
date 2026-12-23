<template>
  <div class="flex flex-col gap-3">
    <div
      v-for="row in rows"
      :key="row.id"
      class="ingredient-row grid items-start gap-2 rounded-lg border border-[var(--p-content-border-color)] p-3 pt-5"
    >
      <FloatLabel variant="on">
        <InputText
          :id="'ingredient-name-' + row.id"
          :model-value="row.name"
          readonly
          fluid
          size="small"
        />
        <label :for="'ingredient-name-' + row.id" class="text-xs">Продукт</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <InputText
          :id="'ingredient-gross-' + row.id"
          :model-value="display(row.amount)"
          inputmode="decimal"
          fluid
          size="small"
          :invalid="!row.amount.trim()"
          @focus="trackGross(row)"
          @blur="followingGross.delete(row.id)"
          @update:model-value="changeGross(row, $event)"
        />
        <label :for="'ingredient-gross-' + row.id" class="text-xs">Брутто</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <Select
          ref="grossUnitSelect"
          :input-id="'ingredient-gross-unit-' + row.id"
          :model-value="row.unit"
          :options="choices(row.unit)"
          append-to="body"
          :pt="{ overlay: { class: 'w-max min-w-full' } }"
          size="small"
          class="w-full"
          :invalid="!row.unit"
          @show="keepUnitDropdownsOpen"
          @update:model-value="changeUnit(row, 'gross', $event)"
        />
        <label :for="'ingredient-gross-unit-' + row.id" class="text-xs">Ед. изм.</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <InputText
          :id="'ingredient-net-' + row.id"
          :model-value="display(row.netAmount)"
          inputmode="decimal"
          fluid
          size="small"
          :invalid="!row.netAmount.trim() || Boolean(row.netNeedsReview)"
          @update:model-value="changeNet(row, $event)"
        />
        <label :for="'ingredient-net-' + row.id" class="text-xs">Нетто</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <Select
          ref="netUnitSelect"
          :input-id="'ingredient-net-unit-' + row.id"
          :model-value="row.netUnit"
          :options="choices(row.netUnit)"
          append-to="body"
          :pt="{ overlay: { class: 'w-max min-w-full' } }"
          size="small"
          class="w-full"
          :invalid="!row.netUnit"
          @show="keepUnitDropdownsOpen"
          @update:model-value="changeUnit(row, 'net', $event)"
        />
        <label :for="'ingredient-net-unit-' + row.id" class="text-xs">Ед. изм.</label>
      </FloatLabel>
      <AppCrossButton label="Удалить исходный продукт" @click="emit('remove', row.id)" />
    </div>
  </div>
</template>
<script setup lang="ts">
import type { ProcessIngredient } from "../types";
import { ref } from "vue";
import { keepPrimeVueOverlayOpenOnScroll, type PrimeVueOverlayRef } from "~/utils/primevue-overlay";
import { baseAmount, unitFactor } from "../utils/balance";
const rows = defineModel<ProcessIngredient[]>({ required: true });
const grossUnitSelect = ref<PrimeVueOverlayRef[]>([]);
const netUnitSelect = ref<PrimeVueOverlayRef[]>([]);
function keepUnitDropdownsOpen() {
  [...grossUnitSelect.value, ...netUnitSelect.value].forEach(keepPrimeVueOverlayOpenOnScroll);
}
const emit = defineEmits<{
  remove: [id: string];
  sourceChanged: [source: { id: string; amount: string; unit: string }];
}>();
const followingGross = new Map<string, boolean>();
function trackGross(row: ProcessIngredient) {
  const gross = baseAmount(row.amount, row.unit);
  const net = baseAmount(row.netAmount, row.netUnit);
  followingGross.set(
    row.id,
    isMass(row.unit) &&
      isMass(row.netUnit) &&
      gross !== undefined &&
      net !== undefined &&
      Math.abs(gross - net) < 0.000001,
  );
}
function changeGross(row: ProcessIngredient, value: string | undefined) {
  const previous = { id: row.id, amount: row.netAmount, unit: row.netUnit };
  if (!followingGross.has(row.id)) trackGross(row);
  row.amount = parse(value);
  if (followingGross.get(row.id)) {
    row.netAmount = row.amount;
    row.netUnit = row.unit;
  }
  emit("sourceChanged", previous);
}
function changeNet(row: ProcessIngredient, value: string | undefined) {
  const previous = { id: row.id, amount: row.netAmount, unit: row.netUnit };
  row.netAmount = parse(value);
  row.netNeedsReview = false;
  emit("sourceChanged", previous);
}
function isMass(unit: string) {
  return unitFactor(unit)?.kind === "mass";
}
function choices(unit: string) {
  return unit && !isMass(unit) ? [unit, "г", "кг"] : ["г", "кг"];
}
function display(amount: string) {
  return amount.replace(".", ",");
}
function parse(value: string | undefined) {
  return (value ?? "").replace(",", ".").replace(/[^0-9.]/g, "");
}
function changeUnit(row: ProcessIngredient, side: "gross" | "net", unit: string) {
  const previousSource = { id: row.id, amount: row.netAmount, unit: row.netUnit };
  const previous = side === "gross" ? row.unit : row.netUnit;
  const amount = side === "gross" ? row.amount : row.netAmount;
  const base = isMass(previous) ? baseAmount(amount, previous) : undefined;
  const target = unitFactor(unit);
  const value = base !== undefined && target?.kind === "mass" ? base / target.factor : undefined;
  const rounded = value === undefined ? undefined : Math.round(value * 1000) / 1000;
  const converted =
    previous === unit
      ? amount
      : value !== undefined && rounded !== undefined && Math.abs(value - rounded) < 0.000000001
        ? String(rounded)
        : "";
  if (side === "gross") {
    row.unit = unit;
    row.amount = converted;
  } else {
    row.netUnit = unit;
    row.netAmount = converted;
  }
  emit("sourceChanged", previousSource);
}
</script>

<style scoped>
.ingredient-row {
  grid-template-columns: minmax(0, 1fr) 2rem;
}

.ingredient-row > :first-child {
  grid-column: 1;
}

.ingredient-row > :last-child {
  grid-column: 2;
  grid-row: 1;
}

.ingredient-row > :nth-child(2),
.ingredient-row > :nth-child(4) {
  grid-column: 1;
}

.ingredient-row > :nth-child(3),
.ingredient-row > :nth-child(5) {
  grid-column: 2;
}

@media (min-width: 640px) {
  .ingredient-row {
    grid-template-columns: minmax(0, 1fr) 4.5rem 6rem 4.5rem 6rem 2rem;
  }

  .ingredient-row > :first-child,
  .ingredient-row > :last-child,
  .ingredient-row > :nth-child(2),
  .ingredient-row > :nth-child(3),
  .ingredient-row > :nth-child(4),
  .ingredient-row > :nth-child(5) {
    grid-column: auto;
    grid-row: auto;
  }
}
</style>
