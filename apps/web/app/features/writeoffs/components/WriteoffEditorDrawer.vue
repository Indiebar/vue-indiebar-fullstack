<template>
  <AppDrawer
    :visible="visible"
    :dismissable="!busy"
    :close-button-props="{ disabled: busy, severity: 'secondary', text: true, rounded: false }"
    position="right"
    block-scroll
    class="drawer-size-md product-form-drawer"
    :pt="{
      content: { class: 'flex min-h-0 flex-1 flex-col' },
      pcCloseButton: { root: { class: '!rounded-md' } },
    }"
    @update:visible="emit('update:visible', $event)"
  >
    <template #header="{ class: titleClass }">
      <div class="flex items-center gap-2">
        <span :class="[titleClass, 'leading-none']">
          {{ editing ? "Изменить списание" : "Создать списание" }}
        </span>
        <AppTag v-if="editing" :value="formatDate(editing.createdAt, timeZone)" />
      </div>
    </template>
    <form
      id="writeoff-editor-form"
      class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pt-3"
      @submit.prevent="submit"
    >
      <AppMessage v-if="errorMessage" severity="error" :closable="false">
        {{ errorMessage }}
      </AppMessage>
      <AppMessage v-if="editing?.productId === null" severity="info" :closable="false">
        {{ editing.productName }} удалён. Можно изменить остальные поля или выбрать другой продукт.
      </AppMessage>
      <div
        v-for="row in rows"
        :key="row.key"
        class="flex flex-col gap-2 rounded-lg border p-3"
        :style="{
          borderColor: 'var(--p-content-border-color)',
          backgroundColor: 'var(--p-surface-100)',
        }"
      >
        <div class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
          <WriteoffProductSelect
            v-model="row.product"
            :company-id="companyId"
            :venue-id="venueId"
            :input-id="`writeoff-product-${row.key}`"
            :invalid="attempted && !row.product && !(editing && editing.productId === null)"
          />
          <AppCrossButton
            v-if="!editing && rows.length > 1"
            label="Удалить продукт"
            class="self-center justify-self-end"
            :disabled="busy"
            @click="removeRow(row.key)"
          />
        </div>
        <div class="grid grid-cols-[minmax(0,1fr)_6rem] gap-2 pt-2">
          <FloatLabel variant="on">
            <InputText
              :id="`writeoff-quantity-${row.key}`"
              v-model="row.quantity"
              inputmode="decimal"
              size="small"
              fluid
              :invalid="attempted && !validQuantity(row.quantity)"
              :disabled="busy"
            />
            <label :for="`writeoff-quantity-${row.key}`" class="text-xs">Кол-во</label>
          </FloatLabel>
          <FloatLabel variant="on">
            <Select
              v-model="row.unitId"
              :input-id="`writeoff-unit-${row.key}`"
              :options="options.units"
              option-label="label"
              option-value="id"
              size="small"
              fluid
              :invalid="attempted && !row.unitId"
              :disabled="busy"
            />
            <label :for="`writeoff-unit-${row.key}`" class="text-xs">Ед. изм.</label>
          </FloatLabel>
        </div>
        <div class="pt-2">
          <FloatLabel variant="on">
            <Select
              v-model="row.reason"
              :input-id="`writeoff-reason-${row.key}`"
              :options="reasonOptions"
              option-label="label"
              option-value="value"
              size="small"
              fluid
              :invalid="attempted && !row.reason"
              :disabled="busy"
            />
            <label :for="`writeoff-reason-${row.key}`" class="text-xs">Причина</label>
          </FloatLabel>
        </div>
        <div class="pt-2">
          <FloatLabel variant="on">
            <Textarea
              :id="`writeoff-comment-${row.key}`"
              v-model="row.comment"
              size="small"
              rows="3"
              maxlength="1000"
              fluid
              class="block resize-none overflow-y-auto"
              :invalid="attempted && row.reason === 'OTHER' && !row.comment.trim()"
              :disabled="busy"
            />
            <label :for="`writeoff-comment-${row.key}`" class="text-xs">
              {{ row.reason === "OTHER" ? "Комментарий (обязательно)" : "Комментарий" }}
            </label>
          </FloatLabel>
        </div>
      </div>
      <Button
        v-if="!editing"
        label="Добавить продукт"
        type="button"
        size="small"
        class="w-full"
        :disabled="busy || rows.length >= 50"
        @click="addRow"
      />
    </form>
    <template #footer>
      <div class="flex w-full flex-wrap items-center justify-between gap-2">
        <Button
          v-if="editing?.canDelete"
          label="Удалить"
          type="button"
          severity="danger"
          size="small"
          :disabled="busy"
          @click="emit('delete', editing)"
        />
        <div class="ml-auto flex flex-wrap justify-end gap-2">
          <Button
            label="Отмена"
            type="button"
            severity="secondary"
            variant="text"
            size="small"
            :disabled="busy"
            @click="emit('update:visible', false)"
          />
          <Button
            label="Сохранить"
            type="submit"
            form="writeoff-editor-form"
            size="small"
            :loading="busy"
            :disabled="busy"
          />
        </div>
      </div>
    </template>
  </AppDrawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import WriteoffProductSelect from "./WriteoffProductSelect.vue";
import type {
  WriteoffOptionsHttpDto,
  WriteoffProductSearchHttpDto,
  WriteoffResponseHttpDto,
  WriteoffRowHttpDto,
  WriteoffRowHttpDtoReason,
  UpdateWriteoffHttpDto,
} from "@indiebar/api-client";

type DraftRow = {
  key: number;
  product: WriteoffProductSearchHttpDto | null;
  quantity: string;
  unitId: string;
  reason: WriteoffRowHttpDtoReason | "";
  comment: string;
};

const props = defineProps<{
  visible: boolean;
  busy: boolean;
  errorMessage: string;
  companyId: string;
  venueId: string;
  options: WriteoffOptionsHttpDto;
  timeZone: string;
  editing: WriteoffResponseHttpDto | null;
}>();
const emit = defineEmits<{
  "update:visible": [visible: boolean];
  submit: [
    payload: { id: string | null; items: Array<WriteoffRowHttpDto | UpdateWriteoffHttpDto> },
  ];
  delete: [item: WriteoffResponseHttpDto];
}>();
const rows = ref<DraftRow[]>([]);
const attempted = ref(false);
let nextKey = 1;

const reasonOptions = computed(() =>
  props.options.reasons.map((value) => ({ value, label: reasonLabel(value) })),
);

watch(
  () => [props.visible, props.editing] as const,
  ([visible, editing]) => {
    if (!visible) {
      attempted.value = false;
      return;
    }
    attempted.value = false;
    if (editing) {
      rows.value = [
        {
          key: nextKey++,
          product: {
            id: editing.productId ?? "",
            type: editing.productType,
            name: editing.productName,
            status: "ACTIVE",
            categoryName: editing.categoryName,
          } as WriteoffProductSearchHttpDto,
          quantity: editing.quantity,
          unitId: editing.unitId,
          reason: editing.reason,
          comment: editing.comment ?? "",
        },
      ];
    } else {
      rows.value = [newRow()];
    }
  },
  { immediate: true },
);

function newRow(): DraftRow {
  return { key: nextKey++, product: null, quantity: "", unitId: "", reason: "", comment: "" };
}

function addRow() {
  rows.value.push(newRow());
}

function removeRow(key: number) {
  rows.value = rows.value.filter((row) => row.key !== key);
}

function validQuantity(value: string) {
  return /^(?:0|[1-9]\d{0,8})(?:\.\d{1,3})?$/.test(value) && Number(value) > 0;
}

function submit() {
  attempted.value = true;
  if (
    !rows.value.length ||
    rows.value.some(
      (row) =>
        (!row.product?.id && !(props.editing && props.editing.productId === null)) ||
        !validQuantity(row.quantity) ||
        !row.unitId ||
        !row.reason ||
        (row.reason === "OTHER" && !row.comment.trim()),
    )
  ) {
    return;
  }
  emit("submit", {
    id: props.editing?.id ?? null,
    items: rows.value.map((row) => ({
      ...(row.product?.id ? { productId: row.product.id } : {}),
      quantity: row.quantity,
      unitId: row.unitId,
      reason: row.reason as WriteoffRowHttpDtoReason,
      ...(row.comment.trim() ? { comment: row.comment.trim() } : {}),
    })),
  });
}

function reasonLabel(value: string) {
  return (
    {
      EXPIRATION: "Истёк срок годности",
      SPOILAGE: "Порча / нарушение условий хранения",
      SPILLAGE: "Пролив / просыпание",
      DAMAGE: "Бой / повреждение упаковки",
      PREPARATION_ERROR: "Ошибка приготовления",
      GUEST_RETURN: "Возврат гостя / претензия к качеству",
      RECIPE_DEVELOPMENT: "Проработка рецептуры",
      TASTING: "Дегустация / контроль качества",
      STAFF_TRAINING: "Обучение сотрудников",
      COMPLIMENTARY: "Угощение / комплимент",
      INTERNAL_USE: "Внутреннее потребление",
      INVENTORY_SHORTAGE: "Недостача при инвентаризации",
      OTHER: "Другое",
    }[value] ?? value
  );
}

function formatDate(value: string, timeZone: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeZone,
  }).format(new Date(value));
}
</script>
