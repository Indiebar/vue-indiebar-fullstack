<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-2">
      <h4 class="text-sm font-semibold">{{ label }}</h4>
      <Button icon="pi pi-plus" :aria-label="'Добавить: ' + label" size="small" @click="addRow" />
    </div>
    <AppMessage v-if="attempted && !optional && !rows.length" severity="error" :closable="false">
      Добавьте хотя бы один продукт.
    </AppMessage>
    <div
      v-for="(row, index) in rows"
      :key="row.id"
      class="grid grid-cols-[minmax(0,1fr)_6rem_auto] items-center gap-x-2 gap-y-4 sm:grid-cols-[minmax(0,1fr)_4.5rem_max-content_auto] sm:gap-2"
    >
      <FloatLabel v-if="sources" variant="on" class="col-span-2 sm:col-span-1">
        <Select
          :input-id="'flow-source-' + row.id"
          :model-value="sourceKey(row)"
          :invalid="
            Boolean(row.source && !sources.some((source) => source.key === sourceKey(row))) ||
            Boolean(attempted && !optional && !row.source) ||
            Boolean(inputIssues?.get(row.id)?.source)
          "
          :options="sources"
          option-label="name"
          option-value="key"
          size="small"
          fluid
          @update:model-value="selectSource(row, $event)"
        />
        <label :for="'flow-source-' + row.id" class="text-xs">Продукт</label>
      </FloatLabel>
      <FloatLabel v-else variant="on" class="col-span-2 sm:col-span-1">
        <InputText
          :id="'flow-name-' + row.id"
          v-model="row.name"
          :invalid="(!optional || Boolean(row.amount)) && !row.name.trim()"
          size="small"
          fluid
        />
        <label :for="'flow-name-' + row.id" class="text-xs">Продукт</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <InputText
          :id="'flow-amount-' + row.id"
          :model-value="editingId === row.id ? editingText : quantityDisplay(row)"
          inputmode="decimal"
          size="small"
          fluid
          :invalid="
            Boolean(row.needsReview) ||
            Boolean(inputIssues?.get(row.id)?.amount) ||
            ((row.name || row.source || row.amount || !optional) && !validAmount(row.amount)) ||
            Boolean(row.unit && !isMass(row.unit))
          "
          @focus="beginAmount(row)"
          @blur="endAmount"
          @update:model-value="updateAmount(row, $event)"
        />
        <label :for="'flow-amount-' + row.id" class="text-xs">Кол-во</label>
      </FloatLabel>
      <FloatLabel variant="on">
        <Select
          :input-id="'flow-unit-' + row.id"
          :model-value="row.unit"
          :options="processUnitLabels"
          :invalid="
            Boolean((!optional || row.name || row.amount || row.source) && !row.unit) ||
            Boolean(row.unit && !isMass(row.unit)) ||
            Boolean(inputIssues?.get(row.id)?.unit)
          "
          size="small"
          class="w-full sm:w-24"
          @update:model-value="changeUnit(row, $event)"
        >
          <template #value="slotProps">{{ row.unit || slotProps.placeholder }}</template>
        </Select>
        <label :for="'flow-unit-' + row.id" class="text-xs">Ед. изм.</label>
      </FloatLabel>
      <AppCrossButton
        :label="'Удалить строку: ' + label"
        class="col-start-3 row-start-1 sm:col-start-auto sm:row-start-auto"
        @click="removeRow(index)"
      />
    </div>
  </div>
</template>
<script setup lang="ts">
import { ref } from "vue";
import { processUnitLabels, unitFactor } from "../utils/balance";
import type { FlowRow } from "../types";
import { processRowId } from "../utils/row-id";
type FlowSource = {
  key: string;
  kind: "ingredient" | "output";
  id: string;
  name: string;
  amount: string;
  unit: string;
};
const rows = defineModel<FlowRow[]>({ required: true });
const emit = defineEmits<{
  sourceChanged: [source: { id: string; amount: string; unit: string }];
  removeRow: [id: string];
}>();
function removeRow(index: number) {
  const [row] = rows.value.splice(index, 1);
  if (row) emit("removeRow", row.id);
}
const props = defineProps<{
  label: string;
  sources?: FlowSource[];
  units: Array<{ id: string; label: string }>;
  optional?: boolean;
  attempted?: boolean;
  invalidIds?: string[];
  inputIssues?: Map<string, { source?: boolean; amount?: boolean; unit?: boolean }>;
}>();
function validAmount(amount: string): boolean {
  const normalized = amount.trim().replace(",", ".");
  return /^\d{1,9}(\.\d{1,3})?$/.test(normalized) && Number(normalized) > 0;
}
function quantityDisplay(row: FlowRow): string {
  if (!row.amount) return "";
  const number = Number(row.amount.replace(",", "."));
  if (!Number.isFinite(number)) return row.amount;
  return number.toLocaleString("ru-RU", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 3,
  });
}
const editingId = ref("");
const editingText = ref("");
function beginAmount(row: FlowRow): void {
  editingId.value = row.id;
  editingText.value = row.amount.replace(".", ",");
}
function endAmount(): void {
  editingId.value = "";
  editingText.value = "";
}
function updateAmount(row: FlowRow, value: string | undefined): void {
  const previous = { id: row.id, amount: row.amount, unit: row.unit };
  const text = (value ?? "").replace(/\s/g, "").replace(".", ",");
  if (!/^\d{0,9}(,\d{0,3})?$/.test(text)) return;
  editingText.value = text;
  row.amount = text.replace(",", ".").replace(/\.$/, "");
  emit("sourceChanged", previous);
}
function changeUnit(row: FlowRow, unit: string) {
  const previousSource = { id: row.id, amount: row.amount, unit: row.unit };
  const previous = unitFactor(row.unit);
  const next = unitFactor(unit);
  if (previous && next && previous.kind === next.kind && row.amount) {
    const converted = (Number(row.amount.replace(",", ".")) * previous.factor) / next.factor;
    const rounded = Math.round(converted * 1000) / 1000;
    row.amount = Math.abs(converted - rounded) < 0.000000001 ? String(rounded) : "";
  }
  if ((!previous || !next || previous.kind !== next.kind) && row.unit !== unit) row.amount = "";
  row.unit = unit;
  emit("sourceChanged", previousSource);
}
function addRow(): void {
  const row: FlowRow = { id: processRowId(), name: "", amount: "", unit: "г" };
  if (props.sources) {
    const source = props.sources.find(
      (item) =>
        !rows.value.some(
          (existing) => existing.source?.kind === item.kind && existing.source.id === item.id,
        ),
    );
    if (source) selectSource(row, source.key);
  }
  rows.value = [...rows.value, row];
}
function isMass(unit: string): boolean {
  return unitFactor(unit)?.kind === "mass";
}
function sourceKey(row: FlowRow): string | undefined {
  return row.source ? row.source.kind + ":" + row.source.id : undefined;
}
function selectSource(row: FlowRow, key: string): void {
  const source = props.sources?.find((item) => item.key === key);
  if (!source) return;
  Object.assign(row, {
    name: source.name,
    amount: source.amount,
    unit: source.unit,
    source: { kind: source.kind, id: source.id },
    needsReview: false,
  });
}
</script>
