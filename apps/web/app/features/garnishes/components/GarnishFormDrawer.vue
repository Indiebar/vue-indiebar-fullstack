<template>
  <AppDrawer
    :visible="visible"
    :dismissable="!saving"
    :close-button-props="{ disabled: saving, severity: 'secondary', text: true, rounded: false }"
    position="right"
    block-scroll
    class="garnish-drawer drawer-size-md product-form-drawer"
    :class="{ 'drawer-size-lg': processMode }"
    :pt="{
      content: { class: 'flex min-h-0 flex-1 flex-col' },
      pcCloseButton: { root: { class: '!rounded-md' } },
    }"
    @update:visible="requestVisibilityChange"
  >
    <template #header="{ class: titleClass }">
      <span :class="[titleClass, 'leading-none']">
        {{
          processMode
            ? "Технологическая карта"
            : mode === "edit"
              ? "Редактировать гарнир"
              : "Создать гарнир"
        }}
      </span>
    </template>
    <LoadingIndicator v-if="referencesQuery.isLoading.value" class="min-h-0 flex-1 items-center" />
    <form
      v-else
      v-show="!processMode"
      id="garnish-form"
      class="flex flex-col gap-4 pt-3"
      :inert="saving"
      @submit.prevent="submit"
    >
      <AppMessage
        v-if="
          processDraft.ingredients?.some(
            (row) => !row.amount || !row.netAmount || row.netNeedsReview,
          )
        "
        severity="warn"
        :closable="false"
      >
        Проверьте брутто и нетто в технологической карте. Откройте её и уточните значения массы.
      </AppMessage>
      <AppMessage v-if="saveError" severity="error" :closable="false">
        {{ saveError }}
      </AppMessage>
      <AppMessage v-if="referencesQuery.isError.value" severity="error" :closable="false">
        Не удалось загрузить справочники. Обновите страницу и попробуйте ещё раз.
      </AppMessage>
      <div class="grid gap-4 pt-2 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div class="flex flex-col gap-2">
          <FloatLabel variant="on">
            <InputText
              id="garnish-name"
              v-model="name"
              size="small"
              fluid
              :invalid="Boolean(errors.name)"
              @input="markDirty"
            />
            <label for="garnish-name" class="text-xs">Название</label>
          </FloatLabel>
        </div>
        <FloatLabel variant="on">
          <Select
            v-model="workflowStatus"
            input-id="garnish-workflow-status"
            :options="workflowStatusOptions"
            option-label="label"
            option-value="value"
            size="small"
            fluid
            @update:model-value="markDirty"
          />
          <label for="garnish-workflow-status" class="text-xs">Статус</label>
        </FloatLabel>
      </div>
      <div class="flex flex-col gap-2">
        <GarnishComponentRows
          :key="componentRowsKey"
          v-model="components"
          :company-id="companyId"
          :venue-id="venueId"
          :service-session-id="serviceSessionId"
          :units="references.units"
          :ingredient-categories="references.ingredientCategories"
          :errors="componentErrors"
          :can-manage="canManage"
          :create-local-ingredient="createLocalIngredient"
          @dirty="markDirty"
          @update:model-value="markDirty"
          @local-ingredient-draft="hasLocalIngredientDraft = $event"
        />
      </div>
      <div class="flex flex-col gap-2">
        <FloatLabel variant="on">
          <Textarea
            id="garnish-technology"
            v-model="technology"
            rows="5"
            size="small"
            fluid
            class="block resize-none overflow-y-auto"
            :invalid="Boolean(errors.technology)"
            @input="markDirty"
          />
          <label for="garnish-technology" class="text-xs">Технология приготовления</label>
        </FloatLabel>
      </div>
      <div class="grid grid-cols-[minmax(0,1fr)_6rem] gap-4 sm:grid-cols-[1fr_10rem]">
        <div class="flex flex-col gap-2">
          <FloatLabel variant="on">
            <InputText
              id="garnish-output"
              :model-value="outputAmount"
              disabled
              inputmode="decimal"
              :maxlength="MAX_PRODUCT_AMOUNT_LENGTH"
              size="small"
              fluid
              :invalid="Boolean(errors.outputAmount)"
              @update:model-value="updateOutputAmount"
            />
            <label for="garnish-output" class="text-xs">Фактический выход</label>
          </FloatLabel>
        </div>
        <div class="flex flex-col gap-2">
          <FloatLabel variant="on">
            <Select
              v-model="outputUnitId"
              disabled
              input-id="garnish-output-unit"
              :options="availableUnits"
              option-label="label"
              option-value="id"
              size="small"
              fluid
              :invalid="Boolean(errors.outputUnitId)"
              @update:model-value="markDirty"
            >
              <template #value="slotProps">
                {{ unitLabel(outputUnitId) || slotProps.placeholder }}
              </template>
            </Select>
            <label for="garnish-output-unit" class="text-xs">Ед. изм.</label>
          </FloatLabel>
        </div>
      </div>
      <div class="flex flex-col gap-2">
        <FloatLabel variant="on">
          <Textarea
            id="garnish-comment"
            v-model="comment"
            rows="3"
            size="small"
            fluid
            class="block resize-none overflow-y-auto"
            :invalid="Boolean(errors.comment)"
            @input="markDirty"
          />
          <label for="garnish-comment" class="text-xs">Комментарий</label>
        </FloatLabel>
      </div>
    </form>
    <LoadingIndicator
      v-if="!referencesQuery.isLoading.value && processMode && !processReady"
      class="min-h-0 flex-1 items-center"
    />
    <ProcessCardEditor
      v-else-if="!referencesQuery.isLoading.value && processMode"
      ref="processEditor"
      v-model="workingDraft"
      :ingredients="processIngredients"
      :station-before-edit="stationBeforeEdit"
      :units="availableUnits ?? []"
      @apply="applyTechnology"
    />
    <AppMessage v-if="processError" severity="error" :closable="false">{{
      processError
    }}</AppMessage>
    <template v-if="!referencesQuery.isLoading.value" #footer>
      <div v-if="!processMode" class="flex w-full flex-wrap justify-end gap-2">
        <Button
          label="Отмена"
          type="button"
          severity="secondary"
          variant="text"
          size="small"
          :disabled="saving"
          @click="requestVisibilityChange(false)"
        />
        <Button
          v-if="canManage"
          label="Технологическая карта"
          type="button"
          severity="secondary"
          variant="outlined"
          size="small"
          :loading="processLoading"
          @click="startTechnology"
        />
        <Button
          v-if="canManage"
          label="Сохранить"
          form="garnish-form"
          type="submit"
          size="small"
          :loading="saving"
          :disabled="
            saving ||
            referencesQuery.isLoading.value ||
            referencesQuery.isError.value ||
            (mode === 'edit' && !isChanged && !processApplied)
          "
        />
      </div>
      <ProcessCardFooter
        v-else-if="processReady"
        :step="processEditor?.step ?? 0"
        @cancel="processMode = false"
        @previous="processEditor?.previous()"
        @next="processEditor?.next()"
        @apply="processEditor?.apply()"
      />
    </template>
  </AppDrawer>
  <AppDialog
    v-model:visible="closeConfirmationVisible"
    modal
    dismissable-mask
    header="Закрыть форму?"
    class="dialog-size-sm"
    :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
    :draggable="false"
  >
    <p class="text-sm text-color-secondary">Несохранённые изменения будут потеряны.</p>
    <template #footer>
      <Button
        label="Продолжить"
        severity="secondary"
        variant="text"
        size="small"
        @click="closeConfirmationVisible = false"
      />
      <Button label="Закрыть" severity="danger" size="small" @click="discardAndClose" />
    </template>
  </AppDialog>
  <GarnishImpactDialog
    :visible="Boolean(impact)"
    :products="impact?.affectedProducts ?? []"
    :saving="saving"
    @cancel="clearImpact"
    @confirm="confirmImpact"
  />
</template>

<script setup lang="ts">
import { ApiRequestError } from "~/utils/api-response";
import ProcessCardEditor from "~/features/product-process/components/ProcessCardEditor.vue";
import ProcessCardFooter from "~/features/product-process/components/ProcessCardFooter.vue";
import { useProcessForm } from "~/features/product-process/composables/useProcessForm";

import { computed, ref, watch } from "vue";
import { useForm } from "vee-validate";
import { z } from "zod";
import type {
  ProductsControllerCreateGarnishMutationBody as CreateGarnishDto,
  ProductsControllerUpdateGarnishMutationBody as UpdateGarnishDto,
} from "@indiebar/api-client";
import type { ProductSearchItem } from "~/features/products/types";
import {
  MAX_PRODUCT_AMOUNT,
  MAX_PRODUCT_AMOUNT_LENGTH,
  sanitizeProductAmountInput,
} from "~/features/products/utils/amount-input";
import GarnishComponentRows, {
  type GarnishComponentErrors,
  type GarnishComponentRow,
} from "./GarnishComponentRows.vue";
import { useGarnishes } from "../composables/useGarnishes";
import GarnishImpactDialog from "./GarnishImpactDialog.vue";
import type { GarnishCardResponseDto, GarnishImpact } from "../composables/useGarnishes";

type Values = {
  name: string;
  workflowStatus: "ACTIVE" | "IN_DEVELOPMENT";
  technology: string;
  comment: string;
  outputAmount: string;
  outputUnitId: string;
};
const props = defineProps<{
  companyId: string;
  venueId: string;
  serviceSessionId?: string;
  visible: boolean;
  canManage: boolean;
  initialProcess?: boolean;
  mode: "create" | "edit";
  garnish?: GarnishCardResponseDto | null;
}>();
const processEditor = ref<InstanceType<typeof ProcessCardEditor> | null>(null);
const {
  processMode,
  processApplied,
  processError,
  processLoading,
  processReady,
  processDraft,
  workingDraft,
  loadProcess,
  openProcess,
  applyProcess,
  resetProcess,
} = useProcessForm(
  () => props.companyId,
  () => props.venueId,
  () => props.garnish?.id,
  () => props.serviceSessionId,
);
const processIngredients = computed(() =>
  components.value
    .filter((row) => row.productId && row.product)
    .map((row) => ({
      id: row.productId,
      name: row.product?.name ?? "",
      amount: String(row.amount),
      unit: unitLabel(row.unitId),
    })),
);
const stationBeforeEdit = ref<Array<{ id: string; name: string; amount: string; unit: string }>>(
  [],
);
const processFingerprint = ref("");
function currentProcessFingerprint(): string {
  return JSON.stringify([
    components.value.map((row) => [row.productId, row.amount, row.unitId]),
    outputAmount.value,
    outputUnitId.value,
  ]);
}
function startTechnology(): void {
  void openProcess(null);
}
function applyTechnology(): void {
  const draft = applyProcess();
  if (draft.ingredients) {
    const ids = new Set(draft.ingredients.map((row) => row.id));
    components.value = components.value.filter((row) => !row.productId || ids.has(row.productId));
  }
  stationBeforeEdit.value = processIngredients.value.map((row) => ({ ...row }));
  const output = draft.output;
  outputAmount.value = output?.amount ?? "";
  outputUnitId.value = output
    ? (references.value.units.find((unit) => unit.label === output.unit)?.id ?? "")
    : "";
  processFingerprint.value = currentProcessFingerprint();
  markDirty();
  void submit();
}
const emit = defineEmits<{
  "update:visible": [visible: boolean];
  created: [garnishId: string];
  updated: [garnishId: string];
}>();
const { createGarnish, createLocalIngredient, referencesQuery, updateGarnish } = useGarnishes(
  () => props.companyId,
  () => props.venueId,
  { list: false, serviceSessionId: props.serviceSessionId },
);
const { defineField, errors, handleSubmit, resetForm, setErrors, values } = useForm<Values>({
  initialValues: initialValues(),
});
const [name] = defineField("name");
const [workflowStatus] = defineField("workflowStatus");
const [technology] = defineField("technology");
const [comment] = defineField("comment");
const [outputAmount] = defineField("outputAmount");
const [outputUnitId] = defineField("outputUnitId");
const dirty = ref(false);
const hasLocalIngredientDraft = ref(false);
const closeConfirmationVisible = ref(false);
const saving = ref(false);
const saveError = ref("");
const componentErrors = ref<GarnishComponentErrors[]>([]);
const validationAttempted = ref(false);
const validatedComponentKeys = ref(new Set<string>());
const amountConstraintMessage =
  "Количество должно быть от 0,001 до 999 999 999,999 и содержать не более трёх знаков после запятой.";
const componentRowsKey = ref(0);
const impact = ref<GarnishImpact | null>(null);
const pendingInput = ref<UpdateGarnishDto | null>(null);
const isChanged = computed(() =>
  props.mode !== "edit" || !props.garnish
    ? true
    : JSON.stringify(currentComparable()) !== JSON.stringify(cardComparable(props.garnish)),
);
const references = computed(
  () => referencesQuery.data.value ?? { units: [], ingredientCategories: [] },
);
const availableUnits = computed(() =>
  references.value.units.filter((unit) => unit.code !== "bar-spoon"),
);
const defaultUnitId = computed(
  () =>
    references.value.units.find((unit) => unit.label.trim().toLocaleLowerCase("ru") === "мл")?.id ??
    "",
);
function unitLabel(unitId: string): string {
  return references.value.units.find((unit) => unit.id === unitId)?.label ?? "";
}
function initialValues(): Values {
  return {
    name: "",
    workflowStatus: "IN_DEVELOPMENT",
    technology: "",
    comment: "",
    outputAmount: "",
    outputUnitId: "",
  };
}
const workflowStatusOptions = [
  { label: "Активен", value: "ACTIVE" },
  { label: "Проработка", value: "IN_DEVELOPMENT" },
];
function emptyComponent(): GarnishComponentRow {
  return {
    key: crypto.randomUUID(),
    productId: "",
    product: null,
    amount: "",
    unitId: defaultUnitId.value,
  };
}
const components = ref<GarnishComponentRow[]>([emptyComponent()]);
watch(defaultUnitId, (unitId) => {
  if (!unitId || props.mode !== "create") return;
  components.value = components.value.map((component) =>
    component.unitId ? component : { ...component, unitId },
  );
});
watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      reset();
      if (props.mode === "edit") void loadProcess();
      if (props.initialProcess) startTechnology();
    } else saveError.value = "";
  },
  { immediate: true },
);
watch(
  () => [values, components.value],
  () => {
    if (validationAttempted.value) refreshValidationState();
  },
  { deep: true, flush: "post" },
);
function markDirty(): void {
  dirty.value = true;
  clearImpact();
}
function updateOutputAmount(value: string | undefined): void {
  outputAmount.value = sanitizeProductAmountInput(value ?? "");
  markDirty();
}
function reset(): void {
  resetProcess();
  componentRowsKey.value += 1;
  const garnish = props.mode === "edit" ? props.garnish : null;
  resetForm({ values: garnish ? valuesFromCard(garnish) : initialValues() });
  components.value = garnish ? rowsFromCard(garnish) : [emptyComponent()];
  dirty.value = false;
  hasLocalIngredientDraft.value = false;
  closeConfirmationVisible.value = false;
  clearImpact();
  saveError.value = "";
  componentErrors.value = [];
  validationAttempted.value = false;
  validatedComponentKeys.value.clear();
  stationBeforeEdit.value = processIngredients.value.map((row) => ({ ...row }));
}
function requestVisibilityChange(next: boolean): void {
  if (saving.value) return;
  if (next) {
    emit("update:visible", true);
    return;
  }
  if (
    props.mode === "edit"
      ? isChanged.value || processApplied.value || hasLocalIngredientDraft.value
      : dirty.value
  ) {
    closeConfirmationVisible.value = true;
    return;
  }
  closeForm();
}
function closeForm(): void {
  closeConfirmationVisible.value = false;
  reset();
  emit("update:visible", false);
}
function discardAndClose(): void {
  closeForm();
}
const submit = handleSubmit(async (values) => {
  if (saving.value || !props.canManage) return;
  saveError.value = "";
  if (processApplied.value && processFingerprint.value !== currentProcessFingerprint()) {
    await openProcess(null);
    return;
  }
  const parsed = schema.safeParse({
    ...values,
    components: components.value.map((item) => ({
      productId: item.productId,
      unitId: item.unitId,
      amount: Number(item.amount.replace(",", ".")),
    })),
  });
  if (!parsed.success) {
    validationAttempted.value = true;
    components.value.forEach((component) => validatedComponentKeys.value.add(component.key));
    refreshValidationState(values);
    return;
  }
  saving.value = true;
  try {
    const input = {
      ...toCreateDto(parsed.data),
      ...(processApplied.value ? { processCard: processDraft.value } : {}),
    };
    if (props.mode === "edit") {
      if (!props.garnish) {
        saveError.value = "Не удалось загрузить гарнир для редактирования.";
        return;
      }
      const result = await updateGarnish(props.garnish.id, input);
      if (result.kind === "confirmation") {
        pendingInput.value = input;
        impact.value = result.impact;
        return;
      }
      reset();
      emit("updated", result.garnish.id);
      emit("update:visible", false);
      return;
    }
    const created = await createGarnish(input);
    reset();
    emit("update:visible", false);
    emit("created", created.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const amountIndex = message.match(/components\.(\d+)\.amount/u)?.[1];
    if (amountIndex !== undefined) {
      validationAttempted.value = true;
      components.value.forEach((component) => validatedComponentKeys.value.add(component.key));
      refreshValidationState();
      saveError.value = `Проверьте количество компонентов. ${amountConstraintMessage}`;
    } else {
      saveError.value = garnishSaveError(error);
    }
  } finally {
    saving.value = false;
  }
});
async function confirmImpact(): Promise<void> {
  if (!props.garnish || !impact.value || !pendingInput.value) return;
  saving.value = true;
  saveError.value = "";
  try {
    const result = await updateGarnish(props.garnish.id, {
      ...pendingInput.value,
      confirmationFingerprint: impact.value.confirmationFingerprint,
    });
    if (result.kind === "confirmation") {
      impact.value = result.impact;
      return;
    }
    reset();
    emit("updated", result.garnish.id);
    emit("update:visible", false);
  } catch (error) {
    clearImpact();
    saveError.value = garnishSaveError(error);
  } finally {
    saving.value = false;
  }
}
function garnishSaveError(error: unknown): string {
  if (error instanceof ApiRequestError && error.message)
    return error.requestId ? `${error.message} Код запроса: ${error.requestId}.` : error.message;
  return error instanceof Error ? error.message : "Не удалось сохранить гарнир.";
}
function clearImpact(): void {
  impact.value = null;
  pendingInput.value = null;
}
function valuesFromCard(card: GarnishCardResponseDto): Values {
  return {
    name: card.name,
    workflowStatus: card.workflowStatus,
    technology: card.technology,
    comment: card.comment ?? "",
    outputAmount: card.output ? String(card.output.amount) : "",
    outputUnitId: card.output?.unitId ?? "",
  };
}
function rowsFromCard(card: GarnishCardResponseDto): GarnishComponentRow[] {
  return card.components.map((component) => ({
    key: crypto.randomUUID(),
    productId: component.productId,
    product: productFromComponent(component),
    amount: String(component.amount),
    unitId: component.unitId,
  }));
}
function productFromComponent(
  component: GarnishCardResponseDto["components"][number],
): ProductSearchItem {
  return {
    id: component.productId,
    name: component.name,
    type: component.productType,
    venueId: component.venueId,
    scope: component.venueId ? "VENUE" : "GLOBAL",
    matchReason: "EXACT_NAME",
    workflowStatus: null,
    brand: null,
    categoryCode: null,
    strength: null,
  };
}
function currentComparable() {
  return comparable({
    name: name.value,
    workflowStatus: workflowStatus.value,
    technology: technology.value,
    comment: comment.value,
    outputAmount: outputAmount.value,
    outputUnitId: outputUnitId.value,
    components: components.value.map((component) => ({
      productId: component.productId,
      unitId: component.unitId,
      amount: Number(component.amount.replace(",", ".")),
    })),
  });
}
function cardComparable(card: GarnishCardResponseDto) {
  return comparable({
    ...valuesFromCard(card),
    components: card.components.map((component) => ({
      productId: component.productId,
      unitId: component.unitId,
      amount: component.amount,
    })),
  });
}
function comparable(value: Values & { components: CreateGarnishDto["components"] }) {
  return {
    name: value.name.trim().replace(/\s+/gu, " "),
    workflowStatus: value.workflowStatus,
    technology: value.technology.trim(),
    comment: value.comment.trim() || null,
    output:
      value.outputAmount.trim() || value.outputUnitId
        ? { amount: Number(value.outputAmount.replace(",", ".")), unitId: value.outputUnitId }
        : null,
    components: value.components,
  };
}
const schema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Укажите название гарнира.")
      .max(160, "Название не должно превышать 160 символов."),
    workflowStatus: z.enum(["ACTIVE", "IN_DEVELOPMENT"]),
    technology: z
      .string()
      .trim()
      .min(1, "Опишите технологию приготовления.")
      .max(10000, "Технология не должна превышать 10000 символов."),
    comment: z.string().max(2000, "Комментарий не должен превышать 2000 символов."),
    outputAmount: z.string(),
    outputUnitId: z.string(),
    components: z
      .array(
        z.object({
          productId: z.string().uuid("Выберите ингредиент или полуфабрикат."),
          unitId: z.string().uuid("Выберите единицу измерения."),
          amount: z
            .number({ error: "Укажите количество компонента." })
            .min(0.001, amountConstraintMessage)
            .max(MAX_PRODUCT_AMOUNT, amountConstraintMessage)
            .refine((value) => Number(value.toFixed(3)) === value, amountConstraintMessage),
        }),
      )
      .min(1, "Добавьте хотя бы один компонент.")
      .max(100, "Допустимо не более 100 компонентов."),
  })
  .superRefine((value, context) => {
    if (!value.outputAmount.trim() && !value.outputUnitId) return;
    const amount = Number(value.outputAmount.replace(",", "."));
    if (
      !Number.isFinite(amount) ||
      amount < 0.001 ||
      amount > MAX_PRODUCT_AMOUNT ||
      Number(amount.toFixed(3)) !== amount
    )
      context.addIssue({
        code: "custom",
        path: ["outputAmount"],
        message: "Выход должен быть от 0,001 до 999 999 999,999.",
      });
    if (!z.string().uuid().safeParse(value.outputUnitId).success)
      context.addIssue({
        code: "custom",
        path: ["outputUnitId"],
        message: "Выберите единицу выхода.",
      });
  });
function currentValues(): Values {
  return {
    name: name.value,
    workflowStatus: workflowStatus.value,
    technology: technology.value,
    comment: comment.value,
    outputAmount: outputAmount.value,
    outputUnitId: outputUnitId.value,
  };
}
function refreshValidationState(values = currentValues()): void {
  const parsed = schema.safeParse({
    ...values,
    components: components.value.map((item) => ({
      productId: item.productId,
      unitId: item.unitId,
      amount: Number(item.amount.replace(",", ".")),
    })),
  });
  const fieldErrors: Partial<Record<keyof Values, string | undefined>> = {
    name: undefined,
    workflowStatus: undefined,
    technology: undefined,
    comment: undefined,
    outputAmount: undefined,
    outputUnitId: undefined,
  };
  const rows = components.value.map(() => ({}) as GarnishComponentErrors);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const [field, index, rowField] = issue.path;
      if (
        field === "components" &&
        typeof index === "number" &&
        (rowField === "productId" || rowField === "amount" || rowField === "unitId")
      ) {
        const row = rows[index];
        const key = components.value[index]?.key;
        if (row && key && validatedComponentKeys.value.has(key)) row[rowField] = true;
      } else if (field === "components" && validationAttempted.value && typeof index !== "number") {
        rows.forEach((row) => {
          row.productId = true;
          row.amount = true;
          row.unitId = true;
        });
      } else if (
        typeof field === "string" &&
        field in initialValues() &&
        validationAttempted.value
      ) {
        fieldErrors[field as keyof Values] = issue.message;
      }
    }
  }
  setErrors(fieldErrors);
  componentErrors.value = rows;
}
function toCreateDto(value: z.infer<typeof schema>): CreateGarnishDto {
  return {
    name: value.name.trim(),
    workflowStatus: value.workflowStatus,
    technology: value.technology.trim(),
    comment: value.comment.trim() || undefined,
    components: value.components,
    output:
      value.outputAmount.trim() || value.outputUnitId
        ? { amount: Number(value.outputAmount.replace(",", ".")), unitId: value.outputUnitId }
        : undefined,
  };
}
</script>
