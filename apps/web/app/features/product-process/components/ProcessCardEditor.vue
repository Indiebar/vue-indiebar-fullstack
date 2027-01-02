<template>
  <div class="flex flex-col gap-4">
    <AppMessage
      v-if="
        draft.ingredients?.some(
          (row) =>
            !row.amount ||
            !row.netAmount ||
            !['г', 'кг'].includes(row.unit) ||
            !['г', 'кг'].includes(row.netUnit),
        )
      "
      severity="warn"
      :closable="false"
    >
      Проверьте брутто и нетто в технологической карте. Укажите массу в граммах или килограммах.
    </AppMessage>
    <AppMessage
      v-if="draft.reviewOrigin === 'process' || draft.reviewOrigin === 'both'"
      severity="warn"
      :closable="false"
    >
      Технологическая карта изменилась. После сохранения проверьте описание приготовления.
    </AppMessage>
    <div class="min-w-0 overflow-x-auto">
      <div class="flex w-max min-w-full flex-nowrap gap-2 bg-[var(--p-drawer-background)]">
        <Button
          v-for="(label, index) in steps"
          :key="label"
          :label="String(index + 1) + '. ' + label"
          size="small"
          class="shrink-0 whitespace-nowrap"
          :severity="step === index ? 'primary' : 'secondary'"
          :variant="step === index ? undefined : 'outlined'"
          @click="goTo(index)"
        />
      </div>
    </div>
    <section v-if="step === 0" class="flex flex-col">
      <div class="pt-2 pb-3">
        <ClassicDetailsEditor v-model="classicDetails" />
      </div>
      <ProcessIngredients
        v-if="draft.ingredients"
        v-model="draft.ingredients"
        @remove="removeIngredient"
        @source-changed="ingredientChanged"
      />
    </section>
    <section v-else-if="step === 1" class="flex flex-col gap-3">
      <AppMessage
        v-if="operationsAttempted && !draft.operations.length"
        severity="error"
        :closable="false"
      >
        Добавьте хотя бы одну операцию.
      </AppMessage>
      <AppMessage v-if="orderError" severity="warn" :closable="false">
        Нельзя переместить операцию перед источником её входа.
      </AppMessage>
      <AppMessage v-if="invalidFlowUnits" severity="warn" :closable="false">
        Укажите массу в граммах или килограммах для входов, выходов и отходов.
      </AppMessage>
      <AppMessage
        v-for="message in inputValidation.messages"
        :key="message"
        severity="error"
        :closable="false"
      >
        {{ message }}
      </AppMessage>
      <VueDraggable
        v-model="draft.operations"
        tag="div"
        class="flex flex-col gap-3"
        :animation="150"
        handle=".process-operation-handle"
        ghost-class="opacity-40"
        :force-fallback="true"
        :fallback-on-body="true"
        :on-move="canMoveOperation"
        @start="orderError = false"
        @end="orderError = false"
      >
        <div
          v-for="(operation, index) in draft.operations"
          :key="operationKey(operation)"
          :data-operation-key="operationKey(operation)"
          class="flex flex-col gap-3 rounded-lg border border-[var(--p-content-border-color)]"
          :style="{ backgroundColor: 'var(--p-surface-100)' }"
          :class="collapsed.has(operation) ? 'px-3 py-0' : 'p-3'"
        >
          <div class="flex items-center gap-2">
            <FloatLabel v-if="!collapsed.has(operation)" variant="on" class="min-w-0 flex-1">
              <InputText
                :id="'process-name-' + index"
                v-model="operation.name"
                :invalid="!operation.name.trim()"
                fluid
                size="small"
              />
              <label :for="'process-name-' + index" class="text-xs">Название операции</label>
            </FloatLabel>
            <h3 v-else class="min-w-0 flex-1 truncate text-sm font-semibold">
              {{ operation.name || "Операция " + (index + 1) }}
            </h3>
            <div class="flex shrink-0 gap-1">
              <Button
                :icon="collapsed.has(operation) ? 'pi pi-chevron-down' : 'pi pi-chevron-up'"
                :aria-label="collapsed.has(operation) ? 'Развернуть' : 'Свернуть'"
                size="small"
                severity="secondary"
                variant="text"
                @click="toggle(operation)"
              />
              <AppCrossButton label="Удалить операцию" @click="removeOperation(index)" />
              <button
                type="button"
                class="process-operation-handle flex h-8 w-8 shrink-0 touch-none cursor-grab items-center justify-center rounded-md text-color-secondary active:cursor-grabbing"
                :aria-label="'Переместить операцию ' + (index + 1)"
                @keydown.up.prevent="moveOperation(index, index - 1)"
                @keydown.down.prevent="moveOperation(index, index + 1)"
              >
                <i class="pi pi-bars" aria-hidden="true" />
              </button>
            </div>
          </div>
          <template v-if="!collapsed.has(operation)">
            <FloatLabel variant="on">
              <AppTextarea
                :id="'process-description-' + index"
                v-model="operation.description"
                rows="3"
              />
              <label :for="'process-description-' + index" class="text-xs">Описание действий</label>
            </FloatLabel>
            <ProcessFlowRows
              v-model="operation.inputs"
              label="Продукт на входе"
              :sources="sources(index)"
              :units="units"
              :attempted="operationsAttempted"
              :input-issues="inputValidation.fields"
            />
            <ProcessFlowRows
              v-model="operation.outputs"
              label="Продукт на выходе"
              :units="units"
              :attempted="operationsAttempted"
              @remove-row="removeOutput"
            />
            <ProcessFlowRows
              v-model="operation.waste"
              label="Отходы продукта"
              :units="units"
              :attempted="operationsAttempted"
              optional
            />
            <div
              v-if="operationEfficiency(operation).percentages.length"
              class="flex flex-wrap gap-x-3 gap-y-1 text-sm text-color-secondary"
            >
              <span v-for="value in operationEfficiency(operation).percentages" :key="value">{{
                value
              }}</span>
            </div>
            <AppMessage
              v-if="operationEfficiency(operation).notice"
              severity="warn"
              :closable="false"
            >
              {{ operationEfficiency(operation).notice }}
            </AppMessage>
          </template>
        </div>
      </VueDraggable>
      <Button
        label="Добавить операцию"
        icon="pi pi-plus"
        severity="secondary"
        variant="outlined"
        size="small"
        class="self-start"
        @click="addOperation"
      />
    </section>
    <section v-else class="flex flex-col gap-3">
      <h3 class="font-semibold">Готовый продукт</h3>
      <div
        class="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]"
      >
        <FloatLabel variant="on" class="col-span-2 min-w-0 sm:col-span-1">
          <Select
            v-model="draft.finalOutputId"
            input-id="process-final-output"
            :options="finalOptions"
            option-label="name"
            option-value="id"
            :invalid="!selectedOutput"
            fluid
            size="small"
          />
          <label for="process-final-output" class="text-xs">Готовый продукт</label>
        </FloatLabel>
        <FloatLabel variant="on">
          <InputText
            id="process-final-amount"
            :model-value="selectedOutput?.amount ?? ''"
            disabled
            fluid
            size="small"
          />
          <label for="process-final-amount" class="text-xs">Фактический выход</label>
        </FloatLabel>
        <FloatLabel variant="on">
          <Select
            input-id="process-final-unit"
            :model-value="selectedOutput?.unit ?? ''"
            :options="selectedOutput?.unit ? [selectedOutput.unit] : []"
            disabled
            fluid
            size="small"
          />
          <label for="process-final-unit" class="text-xs">Ед. изм.</label>
        </FloatLabel>
      </div>
      <FloatLabel
        v-if="selectedOutput && grams(selectedOutput.amount, selectedOutput.unit) === null"
        variant="on"
      >
        <InputText
          id="classic-output-mass"
          v-model="classicDetails.outputMassGrams"
          size="small"
          fluid
          inputmode="decimal"
        />
        <label for="classic-output-mass" class="text-xs"
          >Масса всей готовой партии для классической карты, г</label
        >
      </FloatLabel>
      <section class="flex flex-col gap-3">
        <h3 class="font-semibold">Условия реализации</h3>
        <FloatLabel variant="on">
          <Select
            input-id="process-sale-template"
            :model-value="draft.saleConditions?.type"
            :options="saleOptions"
            :invalid="saleSelectionInvalid"
            option-label="label"
            option-value="value"
            fluid
            size="small"
            @update:model-value="selectSaleType"
          />
          <label for="process-sale-template" class="text-xs">Шаблон или ручной ввод</label>
        </FloatLabel>
        <FloatLabel v-if="draft.saleConditions?.type === 'manual'" variant="on">
          <AppTextarea
            id="process-sale-text"
            :model-value="draft.saleConditions.text ?? ''"
            :invalid="!draft.saleConditions.text?.trim()"
            rows="3"
            @update:model-value="draft.saleConditions.text = $event"
          />
          <label for="process-sale-text" class="text-xs">Условия реализации</label>
        </FloatLabel>
        <template v-if="draft.saleConditions?.type === 'storage'">
          <p class="text-sm">{{ saleConditionsText(draft.saleConditions) }}</p>
          <div class="grid gap-3 sm:grid-cols-2">
            <FloatLabel variant="on">
              <InputText
                id="process-sale-temperature"
                v-model="draft.saleConditions.temperature"
                size="small"
                fluid
              />
              <label for="process-sale-temperature" class="text-xs">Температура, °C</label>
            </FloatLabel>
            <StorageDurationField
              v-model="draft.saleConditions.hours"
              @validity="durationValid = $event"
            />
          </div>
          <p class="text-xs text-color-secondary">
            Поля можно оставить пустыми для заполнения на бумаге.
          </p>
        </template>
      </section>
      <section class="flex flex-col gap-3 pt-2">
        <h3 class="font-semibold">Пищевая ценность на 100 г</h3>
        <div class="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
          <FloatLabel v-for="field in nutritionFields" :key="field.key" variant="on">
            <InputText
              :id="'nutrition-' + field.key"
              v-model="classicDetails[field.key]"
              size="small"
              fluid
              inputmode="decimal"
            />
            <label :for="'nutrition-' + field.key" class="text-xs">{{ field.label }}</label>
          </FloatLabel>
        </div>
      </section>
      <h3 class="font-semibold">Отходы всех операций</h3>
      <p v-if="!allWaste.length" class="text-sm text-color-secondary">Не указаны.</p>
      <div v-for="row in allWaste" :key="row.id" class="flex justify-between text-sm">
        <span>{{ row.name }}</span
        ><span>{{ row.amount }} {{ row.unit }}</span>
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
import {
  linkLegacyProcessSources,
  removeOrphanProcessSources,
  removeProcessSources,
  updateProcessInputs,
} from "../utils/process-sync";
import { VueDraggable, type MoveEvent } from "vue-draggable-plus";
import { computed, ref, shallowReactive, watch } from "vue";
import { processRowId } from "../utils/row-id";
import ProcessFlowRows from "./ProcessFlowRows.vue";
import ClassicDetailsEditor from "./ClassicDetailsEditor.vue";
import StorageDurationField from "./StorageDurationField.vue";
import { grams } from "../utils/classic-mass";
import type { ClassicDetails } from "../types";
import { saleConditionsText } from "../utils/sale-conditions";
import ProcessIngredients from "./ProcessIngredients.vue";
import { baseAmount, operationEfficiency, unitFactor } from "../utils/balance";
import {
  emptyOperation,
  type ProcessOperation,
  type ProcessDraft,
  type FlowRow,
  type ProcessIngredient,
} from "../types";
const draft = defineModel<ProcessDraft>({ required: true });
const props = defineProps<{
  ingredients: Array<{ id: string; name: string; amount: string; unit: string }>;
  units: Array<{ id: string; label: string }>;
  stationBeforeEdit?: Array<{ id: string; name: string; amount: string; unit: string }>;
}>();
const emit = defineEmits<{
  apply: [];
}>();
function normalizeMass(amount: string, unit: string): { amount: string; unit: string } {
  const label = unit.trim().toLowerCase();
  return { amount, unit: label === "г" || label === "кг" ? label : unit };
}
function syncIngredients(
  station: Array<{ id: string; name: string; amount: string; unit: string }>,
  previousStation?: Array<{ id: string; name: string; amount: string; unit: string }>,
) {
  const existing = new Map((draft.value.ingredients ?? []).map((row) => [row.id, row]));
  const legacy = new Map(
    (draft.value.classicDetails?.ingredients ?? []).map((row) => [row.id, row]),
  );
  linkLegacyProcessSources(draft.value);
  const removedFromDraft = new Set(
    [...existing.keys()].filter((id) => !station.some((row) => row.id === id)),
  );
  if (removedFromDraft.size) removeProcessSources(draft.value, removedFromDraft, "station");
  removeOrphanProcessSources(draft.value);

  if (previousStation) {
    const removed = new Set(
      previousStation
        .filter((row) => !station.some((next) => next.id === row.id))
        .map((row) => row.id),
    );
    if (removed.size) removeProcessSources(draft.value, removed, "station");
  }

  draft.value.ingredients = station.map((item) => {
    const previous = existing.get(item.id);
    const oldStation = previousStation?.find((row) => row.id === item.id);
    const changed = oldStation
      ? oldStation.amount !== item.amount ||
        Boolean(oldStation.unit && oldStation.unit !== item.unit)
      : false;
    const mass = ["г", "кг"].includes(item.unit.trim().toLowerCase());
    if (previous && !changed) return { ...previous, name: item.name };
    if (previous && changed) {
      return {
        ...previous,
        name: item.name,
        amount: mass ? item.amount : "",
        unit: mass ? item.unit : "",
        netAmount: mass ? previous.netAmount : "",
        netUnit: mass ? previous.netUnit : "",
        netNeedsReview: mass,
      };
    }
    const masses = legacy.get(item.id);
    const gross = masses?.grossGrams
      ? { amount: masses.grossGrams, unit: "г" }
      : mass
        ? normalizeMass(item.amount, item.unit)
        : { amount: item.amount, unit: "" };
    const net = masses?.netGrams
      ? { amount: masses.netGrams, unit: "г" }
      : { amount: "", unit: mass ? item.unit : "" };
    return { ...item, ...gross, netAmount: net.amount, netUnit: net.unit };
  });
  if (draft.value.classicDetails?.ingredients) delete draft.value.classicDetails.ingredients;
}
let lastStation = props.stationBeforeEdit?.map((row) => ({ ...row }));
watch(
  () => props.ingredients,
  (station) => {
    syncIngredients(station, lastStation);
    lastStation = station.map((row) => ({ ...row }));
  },
  { immediate: true, deep: true },
);
function removeIngredient(id: string) {
  if (!draft.value.ingredients) return;
  draft.value.ingredients = draft.value.ingredients.filter((row) => row.id !== id);
  removeProcessSources(draft.value, new Set([id]), "process");
}
function removeOutput(id: string) {
  removeProcessSources(draft.value, new Set(), "process", new Set([id]));
}
function removeOperation(index: number) {
  const [operation] = draft.value.operations.splice(index, 1);
  if (operation) {
    removeProcessSources(
      draft.value,
      new Set(),
      "process",
      new Set(operation.outputs.map((row) => row.id)),
    );
  }
}
function ingredientChanged(previous: { id: string; amount: string; unit: string }) {
  const row = draft.value.ingredients?.find((item) => item.id === previous.id);
  if (row && (row.netAmount !== previous.amount || row.netUnit !== previous.unit))
    updateProcessInputs(draft.value, row.id, row.netAmount, row.netUnit);
}
const pendingInputs = computed(() =>
  draft.value.operations.some((operation) => operation.inputs.some((row) => row.needsReview)),
);
watch(
  () => ({
    inputs: draft.value.operations.flatMap((operation) =>
      operation.inputs.map((row) => [
        row.id,
        row.source?.kind,
        row.source?.id,
        row.amount,
        row.unit,
      ]),
    ),
    ingredients: draft.value.ingredients?.map((row) => [row.id, row.netAmount, row.netUnit]),
    outputs: draft.value.operations.flatMap((operation) =>
      operation.outputs.map((row) => [row.id, row.amount, row.unit]),
    ),
  }),
  (current, previous) => {
    const inputs = draft.value.operations.flatMap((operation) => operation.inputs);
    for (const input of inputs.filter((row) => row.needsReview && row.source)) {
      const source = input.source!;
      const group = inputs.filter(
        (row) => row.source?.kind === source.kind && row.source.id === source.id,
      );
      const ingredient = draft.value.ingredients?.find((row) => row.id === source.id);
      const output = draft.value.operations
        .flatMap((operation) => operation.outputs)
        .find((row) => row.id === source.id);
      const available =
        source.kind === "ingredient"
          ? ingredient && { amount: ingredient.netAmount, unit: ingredient.netUnit }
          : output;
      const factor = available && unitFactor(available.unit);
      const total = group.reduce(
        (sum, row) => {
          const unit = unitFactor(row.unit);
          const amount = baseAmount(row.amount, row.unit);
          return sum === undefined || !unit || unit.kind !== factor?.kind || amount === undefined
            ? undefined
            : sum + amount;
        },
        0 as number | undefined,
      );
      const limit = available && baseAmount(available.amount, available.unit);
      const edited =
        previous &&
        group.some((row) => {
          const old = previous.inputs.find((item) => item[0] === row.id);
          return old && (old[3] !== row.amount || old[4] !== row.unit);
        });
      if (
        total !== undefined &&
        limit !== undefined &&
        (Math.abs(total - limit) < 0.000001 || (edited && total <= limit + 0.000001))
      )
        group.forEach((row) => (row.needsReview = false));
    }
  },
  { immediate: true },
);
function validIngredients(): boolean {
  return (
    Boolean(draft.value.ingredients?.length) &&
    draft.value.ingredients!.every((row: ProcessIngredient) =>
      Boolean(
        row.amount.trim() &&
        ["г", "кг"].includes(row.unit) &&
        row.netAmount.trim() &&
        ["г", "кг"].includes(row.netUnit) &&
        !row.netNeedsReview,
      ),
    )
  );
}
function goTo(index: number) {
  if (index > 1 && validIngredients() && !validateOperations()) {
    step.value = 1;
    return;
  }
  if (
    (index > 0 && !validIngredients()) ||
    (index > 1 && (pendingInputs.value || invalidFlowUnits.value))
  ) {
    return;
  }
  step.value = index;
}
const nutritionFields = [
  { key: "protein", label: "Белки, г" },
  { key: "fat", label: "Жиры, г" },
  { key: "carbohydrates", label: "Углеводы, г" },
  { key: "calories", label: "Калории, ккал" },
] as const;
const saleOptions = [
  { label: "Ручной ввод", value: "manual" },
  { label: "Использовать сразу после приготовления", value: "immediate" },
  { label: "Хранить в закрытой пищевой ёмкости", value: "storage" },
];
const saleAttempted = ref(false);
const saleSelectionInvalid = computed(() => {
  const conditions = draft.value.saleConditions;
  return (
    saleAttempted.value &&
    (!conditions || (conditions.type === "manual" && !conditions.text?.trim()))
  );
});
function ensureClassicDetails() {
  if (!draft.value.classicDetails) draft.value.classicDetails = {};
  if (draft.value.classicDetails.source === undefined) {
    draft.value.classicDetails.source = "СТО 001-2026 «Фирменные напитки и заготовки»";
  }
}
ensureClassicDetails();
function selectSaleType(type: "manual" | "immediate" | "storage") {
  if (draft.value.saleConditions?.type !== type) {
    durationValid.value = true;
    draft.value.saleConditions = { type };
  }
}
const durationValid = ref(true);
function validSaleConditions(): boolean {
  const conditions = draft.value.saleConditions;
  if (!conditions) return false;
  if (conditions.type === "manual") return Boolean(conditions.text?.trim());
  if (conditions.type === "immediate") return true;
  return (
    durationValid.value &&
    (!conditions.temperature ||
      /^-?\d{1,4}(\.\d{1,3})?$/.test(conditions.temperature.replace(",", "."))) &&
    (!conditions.hours ||
      (/^\d{1,6}(\.\d{1,3})?$/.test(conditions.hours.replace(",", ".")) &&
        Number(conditions.hours.replace(",", ".")) > 0))
  );
}
function normalizeSaleConditions() {
  const conditions = draft.value.saleConditions;
  if (conditions?.type === "storage") {
    if (conditions.temperature) conditions.temperature = conditions.temperature.replace(",", ".");
    if (conditions.hours) conditions.hours = conditions.hours.replace(",", ".");
  }
}
const classicDetails = computed<ClassicDetails>({
  get: () => draft.value.classicDetails ?? {},
  set: (value) => {
    draft.value.classicDetails = value;
  },
});
const step = ref(0);
const operationKeys = new WeakMap<ProcessOperation, string>();
function operationKey(operation: ProcessOperation): string {
  let key = operationKeys.get(operation);
  if (!key) {
    key = processRowId();
    operationKeys.set(operation, key);
  }
  return key;
}
const orderError = ref(false);
function orderViolations(operations: ProcessOperation[]): Set<string> {
  const available = new Set<string>();
  const allOutputs = new Set(
    operations.flatMap((operation) => operation.outputs.map((row) => row.id)),
  );
  const violations = new Set<string>();
  for (const operation of operations) {
    for (const row of operation.inputs) {
      if (
        row.source?.kind === "output" &&
        allOutputs.has(row.source.id) &&
        !available.has(row.source.id)
      )
        violations.add(operationKey(operation) + ":" + row.id + ":" + row.source.id);
    }
    operation.outputs.forEach((row) => available.add(row.id));
  }
  return violations;
}
function validOperationOrder(operations: ProcessOperation[]): boolean {
  const existing = orderViolations(draft.value.operations);
  return [...orderViolations(operations)].every((edge) => existing.has(edge));
}
function moveOperation(from: number, to: number): void {
  orderError.value = false;
  if (
    from < 0 ||
    to < 0 ||
    from >= draft.value.operations.length ||
    to >= draft.value.operations.length
  )
    return;
  const next = [...draft.value.operations];
  const [operation] = next.splice(from, 1);
  if (!operation) return;
  next.splice(to, 0, operation);
  orderError.value = !validOperationOrder(next);
  if (!orderError.value) draft.value.operations = next;
}
function canMoveOperation(event: MoveEvent): boolean {
  orderError.value = false;
  const draggedKey =
    event.dragged.closest<HTMLElement>("[data-operation-key]")?.dataset.operationKey;
  const relatedKey =
    event.related.closest<HTMLElement>("[data-operation-key]")?.dataset.operationKey;
  if (!draggedKey || !relatedKey || draggedKey === relatedKey) return false;
  const byKey = new Map(
    draft.value.operations.map((operation) => [operationKey(operation), operation]),
  );
  // Во время перетаскивания DOM уже может иметь другой порядок, чем модель.
  const next = Array.from(event.from.children)
    .map((element) => byKey.get((element as HTMLElement).dataset.operationKey ?? ""))
    .filter((operation): operation is ProcessOperation => Boolean(operation));
  const from = next.findIndex((operation) => operationKey(operation) === draggedKey);
  if (from < 0) return false;
  const [operation] = next.splice(from, 1);
  const target = next.findIndex((item) => operationKey(item) === relatedKey);
  if (!operation || target < 0) return false;
  next.splice(target + (event.willInsertAfter ? 1 : 0), 0, operation);
  orderError.value = !validOperationOrder(next);
  return !orderError.value;
}
const collapsed = shallowReactive(new Set<ProcessOperation>());
const steps = ["Исходный продукт", "Описание приготовления", "Выход продукта"];
function toggle(operation: ProcessOperation): void {
  if (collapsed.has(operation)) collapsed.delete(operation);
  else collapsed.add(operation);
}
function sources(index: number) {
  return [
    ...(draft.value.ingredients ?? [])
      .filter((item) => item.netAmount && item.netUnit)
      .map((item) => ({
        id: item.id,
        name: item.name,
        amount: item.netAmount,
        unit: item.netUnit,
        key: "ingredient:" + item.id,
        kind: "ingredient" as const,
      })),
    ...draft.value.operations
      .slice(0, index)
      .flatMap((op) =>
        op.outputs
          .filter((item) => item.name && item.amount && unitFactor(item.unit)?.kind === "mass")
          .map((item) => ({ ...item, key: "output:" + item.id, kind: "output" as const })),
      ),
  ];
}
const initialized = new WeakSet<ProcessOperation>();
function initialize(operation: ProcessOperation, index: number): void {
  if (initialized.has(operation)) return;
  initialized.add(operation);
  const emptyRow = (): FlowRow => ({ id: processRowId(), name: "", amount: "", unit: "г" });
  if (!operation.inputs.length) {
    const source = sources(index)[0];
    operation.inputs.push(
      source
        ? {
            id: processRowId(),
            name: source.name,
            amount: source.amount,
            unit: source.unit,
            source: { kind: source.kind, id: source.id },
          }
        : emptyRow(),
    );
  }
  if (!operation.outputs.length) operation.outputs.push(emptyRow());
  if (!operation.waste.length) operation.waste.push(emptyRow());
}
watch(step, (value) => {
  if (value === 1) {
    if (!draft.value.operations.length) draft.value.operations.push(emptyOperation());
    draft.value.operations.forEach(initialize);
  }
});
function previous(): void {
  if (step.value > 0) step.value--;
}
defineExpose({ step, next, previous, apply });
function addOperation(): void {
  const operation = emptyOperation();
  const previous = draft.value.operations.at(-1);
  if (previous)
    operation.inputs = previous.outputs
      .filter((row) => row.name && row.amount && row.unit)
      .map((row) => ({
        ...row,
        id: processRowId(),
        source: { kind: "output", id: row.id },
      }));
  draft.value.operations.push(operation);
  initialize(draft.value.operations.at(-1)!, draft.value.operations.length - 1);
}
const finalOptions = computed(() =>
  draft.value.operations.flatMap((op) => op.outputs).filter((row) => row.name),
);
const selectedOutput = computed(() =>
  finalOptions.value.find((row) => row.id === draft.value.finalOutputId),
);
const allWaste = computed(() =>
  draft.value.operations
    .flatMap((op) => op.waste)
    .filter((row) => row.name && row.amount && row.unit),
);
const invalidFlowUnits = computed(() =>
  draft.value.operations.some((operation) =>
    [...operation.inputs, ...operation.outputs, ...operation.waste].some(
      (row) => (row.name || row.amount || row.source) && unitFactor(row.unit)?.kind !== "mass",
    ),
  ),
);
const operationsAttempted = ref(false);
const inputValidation = computed(() => {
  type Issue = { source?: boolean; amount?: boolean; unit?: boolean };
  type Available = { name: string; amount: string; unit: string };
  const fields = new Map<string, Issue>();
  const messages: string[] = [];
  const available = new Map<string, Available>(
    (draft.value.ingredients ?? []).map((row) => [
      `ingredient:${row.id}`,
      { name: row.name, amount: row.netAmount, unit: row.netUnit },
    ]),
  );
  const groups = new Map<string, { source: Available; rows: FlowRow[]; grams: number }>();
  const validAmount = (value: string) => {
    const text = value.trim().replace(",", ".");
    return /^\d{1,9}(\.\d{1,3})?$/.test(text) && Number(text) > 0;
  };
  const display = (amount: number, unit: string) =>
    `${amount.toLocaleString("ru-RU", { maximumFractionDigits: 6 })} ${unit}`;
  for (const operation of draft.value.operations) {
    for (const row of operation.inputs) {
      const key = row.source && `${row.source.kind}:${row.source.id}`;
      const source = key ? available.get(key) : undefined;
      const issue: Issue = {};
      if (!source) {
        if (row.source || row.name || row.amount || operationsAttempted.value) {
          issue.source = true;
          messages.push(
            `${row.name || "Вход"}: выберите исходный продукт или выход предыдущей операции.`,
          );
        }
      } else if (
        unitFactor(source.unit)?.kind !== "mass" ||
        unitFactor(row.unit)?.kind !== "mass"
      ) {
        issue.unit = true;
        issue.source = unitFactor(source.unit)?.kind !== "mass";
        messages.push(
          `${source.name}: единицы несопоставимы. Укажите массу источника и входа в г или кг.`,
        );
      } else if (key && validAmount(source.amount) && validAmount(row.amount)) {
        const group = groups.get(key) ?? { source, rows: [], grams: 0 };
        group.rows.push(row);
        group.grams += baseAmount(row.amount, row.unit) ?? 0;
        groups.set(key, group);
      } else if (source && !validAmount(source.amount)) {
        issue.source = true;
        messages.push(`${source.name}: сначала укажите доступную массу источника.`);
      }
      if (Object.keys(issue).length) fields.set(row.id, issue);
    }
    for (const row of operation.outputs) available.set(`output:${row.id}`, row);
  }
  for (const { source, rows, grams } of groups.values()) {
    const limit = baseAmount(source.amount, source.unit);
    const factor = unitFactor(source.unit);
    if (limit === undefined || !factor) continue;
    const exceeded = grams > limit + 0.000001;
    if (!exceeded && !rows.some((row) => row.needsReview)) continue;
    rows.forEach((row) => fields.set(row.id, { ...fields.get(row.id), amount: true }));
    const quantities = `доступно ${display(limit / factor.factor, source.unit)}, введено ${display(grams / factor.factor, source.unit)}`;
    messages.push(
      exceeded
        ? `${source.name}: суммарный расход превышает доступную массу, ${quantities}.`
        : `${source.name}: проверьте распределение количества, ${quantities}.`,
    );
  }
  return { fields, messages: [...new Set(messages)] };
});
function validateOperations(): boolean {
  operationsAttempted.value = true;
  if (!draft.value.operations.length) return false;
  const validRow = (row: FlowRow) => {
    const amount = row.amount.trim().replace(",", ".");
    return (
      Boolean(row.name.trim()) &&
      unitFactor(row.unit)?.kind === "mass" &&
      /^\d{1,9}(\.\d{1,3})?$/.test(amount) &&
      Number(amount) > 0
    );
  };
  const populated = (row: FlowRow) => Boolean(row.name.trim() || row.amount.trim() || row.source);
  let valid = inputValidation.value.fields.size === 0;
  draft.value.operations.forEach((operation, index) => {
    const inputs = operation.inputs;
    const outputs = operation.outputs;
    const available = sources(index);
    const invalid =
      !operation.name.trim() ||
      !inputs.length ||
      !outputs.length ||
      inputs.some(
        (row) =>
          inputValidation.value.fields.has(row.id) ||
          !row.source ||
          !available.some(
            (source) => source.kind === row.source?.kind && source.id === row.source.id,
          ) ||
          !validRow(row),
      ) ||
      outputs.some((row) => !validRow(row)) ||
      operation.waste.filter(populated).some((row) => !validRow(row));
    if (invalid) {
      collapsed.delete(operation);
      valid = false;
    }
  });
  return valid;
}
function next(): void {
  if (step.value === 1 && !validateOperations()) return;
  if (step.value === 1 && (pendingInputs.value || invalidFlowUnits.value)) return;
  if (step.value === 0 && !validIngredients()) {
    return;
  }
  if (step.value < 2) step.value++;
}
function apply(): void {
  if (!validateOperations()) {
    step.value = 1;
    return;
  }
  saleAttempted.value = true;
  const classic = draft.value.classicDetails;
  if (classic) {
    const normalizeMass = (value: string | undefined) => value?.trim().replace(",", ".");
    classic.outputMassGrams = normalizeMass(classic.outputMassGrams);
    for (const field of nutritionFields) {
      const value = normalizeMass(classic[field.key]);
      if (value && !/^\d{1,9}(\.\d{1,3})?$/.test(value)) {
        step.value = 2;
        return;
      }
      classic[field.key] = value;
    }
    const masses = [classic.outputMassGrams];
    if (
      masses.some((value) => value && (!/^\d{1,9}(\.\d{1,3})?$/.test(value) || Number(value) <= 0))
    ) {
      step.value = 2;
      return;
    }
  }
  if (!validSaleConditions()) {
    step.value = 2;
    return;
  }
  normalizeSaleConditions();
  if (pendingInputs.value || invalidFlowUnits.value) {
    step.value = 1;
    return;
  }
  if (!validIngredients()) {
    step.value = 0;
    return;
  }
  if (
    !selectedOutput.value ||
    !selectedOutput.value.unit ||
    !(Number(selectedOutput.value.amount.replace(",", ".")) > 0)
  ) {
    return;
  }
  if (draft.value.operations.some((op) => !op.name.trim())) {
    step.value = 1;
    return;
  }
  for (const op of draft.value.operations) {
    const populated = (row: FlowRow) => Boolean(row.name || row.amount || row.source);
    op.inputs = op.inputs.filter(populated);
    op.outputs = op.outputs.filter(populated);
    op.waste = op.waste.filter(populated);
    for (const row of [...op.inputs, ...op.outputs, ...op.waste]) {
      row.amount = row.amount.trim().replace(",", ".");
      if (
        !row.name.trim() ||
        !row.unit.trim() ||
        !/^\d{1,9}(\.\d{1,3})?$/.test(row.amount) ||
        Number(row.amount) <= 0
      ) {
        step.value = 1;
        return;
      }
    }
  }
  draft.value.output = {
    amount: selectedOutput.value.amount.replace(",", "."),
    unit: selectedOutput.value.unit,
  };
  emit("apply");
}
</script>
