<template>
  <section class="w-full min-w-0 pt-2">
    <header class="flex shrink-0 flex-wrap items-center gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <Button
          icon="pi pi-chevron-left"
          severity="secondary"
          variant="outlined"
          size="small"
          aria-label="Предыдущий месяц"
          :disabled="!canMoveMonth(-1)"
          @click="moveMonth(-1)"
        />
        <span class="min-w-0 text-center text-sm">{{ currentMonthLabel }}</span>
        <Button
          icon="pi pi-chevron-right"
          severity="secondary"
          variant="outlined"
          size="small"
          aria-label="Следующий месяц"
          :disabled="!canMoveMonth(1)"
          @click="moveMonth(1)"
        />
      </div>
      <div class="ml-auto flex flex-wrap items-center justify-end gap-2">
        <Button
          v-if="canExportPdf"
          label="Скачать PDF"
          severity="secondary"
          variant="outlined"
          size="small"
          :disabled="optionsQuery.isLoading.value || optionsQuery.isError.value"
          @click="openExportDialog"
        />
        <div class="hidden shrink-0 items-center md:flex">
          <Button
            label="Создать списание"
            size="small"
            class="whitespace-nowrap"
            :disabled="optionsQuery.isLoading.value || optionsQuery.isError.value"
            @click="openCreate"
          />
        </div>
      </div>
    </header>

    <div
      class="mb-5 grid grid-cols-2 items-center gap-3 pt-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-[minmax(0,1fr)_14rem_12rem_12rem]"
    >
      <FloatLabel
        variant="on"
        class="order-1 col-span-2 min-w-0 md:col-span-3 xl:order-1 xl:col-span-1"
      >
        <IconField>
          <InputIcon class="pi pi-search" />
          <InputText
            id="writeoffs-search"
            v-model="search"
            size="small"
            class="w-full"
            aria-label="Поиск списаний по продукту"
            @input="applyFilters"
          />
        </IconField>
        <label for="writeoffs-search" class="text-xs">Поиск</label>
      </FloatLabel>
      <FloatLabel variant="on" class="order-2 min-w-0 lg:order-2">
        <Select
          v-model="type"
          input-id="writeoffs-type"
          :options="typeOptions"
          option-label="label"
          option-value="value"
          size="small"
          class="w-full"
          show-clear
          @update:model-value="applyFilters"
        />
        <label for="writeoffs-type" class="text-xs">Тип продукции</label>
      </FloatLabel>
      <FloatLabel
        variant="on"
        class="order-4 col-span-2 min-w-0 md:order-3 md:col-span-1 xl:order-3 xl:col-span-1"
      >
        <Select
          v-model="reason"
          input-id="writeoffs-reason-filter"
          :options="reasonOptions"
          option-label="label"
          option-value="value"
          size="small"
          class="w-full"
          show-clear
          @update:model-value="applyFilters"
        />
        <label for="writeoffs-reason-filter" class="text-xs">Причина</label>
      </FloatLabel>
      <FloatLabel variant="on" class="order-3 min-w-0 md:order-4 xl:order-4">
        <Select
          v-model="category"
          input-id="writeoffs-category"
          :options="options.categories"
          size="small"
          class="w-full"
          show-clear
          @update:model-value="applyFilters"
        />
        <label for="writeoffs-category" class="text-xs">Категория</label>
      </FloatLabel>
    </div>

    <AppMessage v-if="actionError" severity="error" :closable="false" class="mb-3">
      {{ actionError }}
    </AppMessage>
    <LoadingIndicator v-if="optionsQuery.isLoading.value || listQuery.isLoading.value" screen />
    <AppMessage
      v-else-if="optionsQuery.isError.value || listQuery.isError.value"
      severity="error"
      :closable="false"
    >
      Не удалось загрузить журнал списаний. Попробуйте обновить страницу.
    </AppMessage>
    <div
      v-else-if="!list.items.length"
      class="mt-5 rounded-lg border border-dashed border-surface p-6 text-center"
      style="border-color: var(--p-content-border-color)"
    >
      <p class="text-xs text-color-secondary">
        {{
          hasFilters
            ? "По заданным условиям списания не найдены."
            : "За выбранный месяц списаний нет. Вы можете их создать."
        }}
      </p>
    </div>
    <div v-else class="min-w-0 overflow-x-auto">
      <DataTable
        :value="list.items"
        data-key="id"
        size="small"
        row-hover
        class="catalog-list-table writeoffs-table w-full text-sm"
        :pt="tablePt"
        :row-class="writeoffRowClass"
        @row-click="handleRowClick"
      >
        <Column field="productName" header="Продукт" :pt="columnPt">
          <template #body="{ data }">
            <span class="block truncate font-medium">{{ data.productName }}</span>
          </template>
        </Column>
        <Column
          header=""
          header-class="writeoffs-spacer-column !p-0"
          body-class="writeoffs-spacer-column !p-0"
        />
        <Column
          field="reason"
          header="Причина"
          style="width: 1%; white-space: nowrap"
          :pt="columnPt"
        >
          <template #body="{ data }">
            <span class="min-w-40">{{ reasonLabel(data.reason) }}</span>
          </template>
        </Column>
        <Column
          header=""
          header-class="writeoffs-spacer-column !p-0"
          body-class="writeoffs-spacer-column !p-0"
        />
        <Column
          field="quantity"
          header="Количество"
          style="width: 1%; white-space: nowrap"
          :pt="columnPt"
        >
          <template #body="{ data }">{{ data.quantity }} {{ data.unitLabel }}</template>
        </Column>
        <Column
          header=""
          header-class="writeoffs-spacer-column !p-0"
          body-class="writeoffs-spacer-column !p-0"
        />
        <Column
          field="createdAt"
          header="Дата"
          style="width: 1%; white-space: nowrap"
          :pt="columnPt"
        >
          <template #body="{ data }">{{ formatDate(data.createdAt) }}</template>
        </Column>
        <Column
          header=""
          header-class="writeoffs-spacer-column !p-0"
          body-class="writeoffs-spacer-column !p-0"
        />
        <Column
          field="categoryName"
          header="Категория"
          style="width: 1%; white-space: nowrap"
          :pt="columnPt"
        >
          <template #body="{ data }">{{ data.categoryName ?? "Не указана" }}</template>
        </Column>
        <Column
          header=""
          header-class="writeoffs-spacer-column !p-0"
          body-class="writeoffs-spacer-column !p-0"
        />
        <Column
          field="productType"
          header="Тип"
          style="width: 1%; white-space: nowrap"
          :pt="columnPt"
        >
          <template #body="{ data }"><AppTag :value="typeLabel(data.productType)" /></template>
        </Column>
      </DataTable>
      <Paginator
        v-if="list.totalRecords > pageSize"
        :template="responsivePaginatorTemplate"
        :current-page-report-template="paginatorCurrentPageReportTemplate"
        :first="(page - 1) * pageSize"
        :rows="pageSize"
        :total-records="list.totalRecords"
        :rows-per-page-options="pageSizeOptions"
        :pt="paginatorPt"
        class="mt-3"
        @page="handlePageChange"
      />
    </div>

    <WriteoffEditorDrawer
      :visible="editorVisible"
      :busy="saving || deleting"
      :error-message="actionError"
      :company-id="companyId"
      :venue-id="venueId"
      :options="options"
      :time-zone="options.timeZone"
      :editing="editing"
      @update:visible="setEditorVisible"
      @submit="save"
      @delete="confirmDelete"
    />
    <AppDialog
      v-model:visible="deleteVisible"
      modal
      :draggable="false"
      :dismissable-mask="!deleting"
      :close-on-escape="!deleting"
      :close-button-props="{
        disabled: deleting,
        severity: 'secondary',
        text: true,
        rounded: false,
      }"
      header="Удалить списание?"
      class="dialog-size-md"
      :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
    >
      <p v-if="deleteTarget" class="text-sm">
        Запись «{{ deleteTarget.productName }}» будет удалена из журнала. Действие останется в
        истории.
      </p>
      <AppMessage v-if="actionError" severity="error" :closable="false" class="mt-3">
        {{ actionError }}
      </AppMessage>
      <template #footer>
        <Button
          label="Отмена"
          severity="secondary"
          variant="text"
          size="small"
          :disabled="deleting"
          @click="deleteVisible = false"
        />
        <Button
          label="Удалить"
          severity="danger"
          size="small"
          :loading="deleting"
          :disabled="deleting"
          @click="remove"
        />
      </template>
    </AppDialog>
    <AppDialog
      v-if="canExportPdf"
      v-model:visible="exportVisible"
      modal
      :dismissable-mask="!downloading"
      :closable="!downloading"
      :close-on-escape="!downloading"
      :close-button-props="{ disabled: downloading }"
      header="Выгрузка списаний"
      class="dialog-size-sm"
      :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
      :draggable="false"
    >
      <div class="space-y-4">
        <AppMessage v-if="exportError" severity="error" :closable="false">
          {{ exportError }}
        </AppMessage>
        <AppMessage
          v-if="exportFrom && exportTo && exportFrom > exportTo"
          severity="error"
          :closable="false"
        >
          Дата начала должна быть не позже даты окончания.
        </AppMessage>
        <div class="grid gap-3 pt-2 sm:grid-cols-2">
          <div class="space-y-2">
            <label for="writeoffs-export-from" class="text-sm">С даты</label>
            <AppDatePicker
              v-model="exportFrom"
              input-id="writeoffs-export-from"
              :min-date="minimumExportDate"
              :max-date="maximumExportDate"
              :disabled="downloading"
            />
          </div>
          <div class="space-y-2">
            <label for="writeoffs-export-to" class="text-sm">По дату</label>
            <AppDatePicker
              v-model="exportTo"
              input-id="writeoffs-export-to"
              :min-date="minimumExportDate"
              :max-date="maximumExportDate"
              :disabled="downloading"
            />
          </div>
        </div>
        <div class="flex justify-end">
          <Button
            label="Скачать PDF"
            size="small"
            :loading="downloading"
            :disabled="!canDownloadPdf"
            @click="downloadSelectedPeriod"
          />
        </div>
      </div>
    </AppDialog>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type {
  WriteoffResponseHttpDto,
  WriteoffRowHttpDto,
  WriteoffRowHttpDtoReason,
  UpdateWriteoffHttpDto,
  WriteoffOptionsHttpDto,
  WriteoffsControllerListParams,
} from "@indiebar/api-client";
import { useWriteoffs } from "../composables/useWriteoffs";
import WriteoffEditorDrawer from "./WriteoffEditorDrawer.vue";
import IconField from "primevue/iconfield";
import InputIcon from "primevue/inputicon";
import { paginatorCurrentPageReportTemplate, responsivePaginatorTemplate } from "~/utils/paginator";

const props = defineProps<{ companyId: string; venueId: string; canExportPdf: boolean }>();
const route = useRoute();
const router = useRouter();
const { pageSize, pageSizeOptions, setPageSize } = usePageSizePreference();
const selectedMonth = ref(queryString(route.query.month));
const search = ref(queryString(route.query.search));
const reason = ref(queryString(route.query.reason) || undefined);
const type = ref(queryString(route.query.type) || undefined);
const category = ref(queryString(route.query.category) || undefined);
const editorVisible = ref(false);
const deleteVisible = ref(false);
const deleteTarget = ref<WriteoffResponseHttpDto | null>(null);
const editing = ref<WriteoffResponseHttpDto | null>(null);
const saving = ref(false);
const deleting = ref(false);
const downloading = ref(false);
const exportVisible = ref(false);
const exportFrom = ref<Date | null>(null);
const exportTo = ref<Date | null>(null);
const exportError = ref("");
const actionError = ref("");
const today = new Date();
const initialMonthValue = ref(
  `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`,
);
const month = computed(() => parseMonth(selectedMonth.value || initialMonthValue.value));
const page = computed(() => {
  const parsed = Number.parseInt(queryString(route.query.page) || "1", 10);
  return Math.max(Number.isInteger(parsed) ? parsed : 1, 1);
});
const params = computed<WriteoffsControllerListParams>(() => ({
  year: month.value.year,
  month: month.value.month,
  search: search.value.trim() || undefined,
  reason: reason.value as WriteoffRowHttpDtoReason | undefined,
  type: type.value as WriteoffsControllerListParams["type"],
  category: category.value,
  page: page.value,
  limit: pageSize.value,
}));
const { optionsQuery, listQuery, createRows, updateRow, deleteRow, downloadPdf } = useWriteoffs(
  () => props.companyId,
  () => props.venueId,
  params,
);
const options = computed<WriteoffOptionsHttpDto>(() => optionsQuery.data.value ?? emptyOptions);
const currentMonthValue = computed(() =>
  optionsQuery.data.value
    ? `${optionsQuery.data.value.year}-${String(optionsQuery.data.value.month).padStart(2, "0")}`
    : initialMonthValue.value,
);
const monthOptions = computed(() => {
  const current = optionsQuery.data.value;
  if (!current) return [];
  return Array.from({ length: 12 }, (_, index) => {
    const total = current.year * 12 + current.month - 1 - (11 - index);
    const year = Math.floor(total / 12);
    const monthNumber = (total % 12) + 1;
    const value = `${year}-${String(monthNumber).padStart(2, "0")}`;
    return { value, label: monthLabel(year, monthNumber, current.timeZone) };
  });
});
const currentMonthLabel = computed(() => {
  const value = month.value;
  return value.year ? monthLabel(value.year, value.month, options.value.timeZone) : "";
});
const minimumExportDate = computed(() => {
  const { year, month: monthNumber } = options.value;
  return year >= 2000 ? new Date(year, monthNumber - 12, 1) : undefined;
});
const maximumExportDate = computed(() => venueToday(options.value.timeZone));
const canDownloadPdf = computed(
  () =>
    props.canExportPdf &&
    Boolean(exportFrom.value && exportTo.value && exportFrom.value <= exportTo.value),
);
const hasFilters = computed(() =>
  Boolean(search.value.trim() || reason.value || type.value || category.value),
);
const reasonOptions = computed(() =>
  options.value.reasons.map((value) => ({ value, label: reasonLabel(value) })),
);
const typeOptions = [
  { value: "INGREDIENT", label: "Ингредиент" },
  { value: "PREPARATION", label: "Полуфабрикат" },
  { value: "GARNISH", label: "Гарнир" },
  { value: "COCKTAIL", label: "Коктейль" },
];
const list = computed(() => listQuery.data.value ?? { items: [], totalRecords: 0 });
const totalPages = computed(() => Math.max(1, Math.ceil(list.value.totalRecords / pageSize.value)));
const tablePt = {
  root: {
    style: {
      "--p-datatable-row-hover-background":
        "color-mix(in srgb, var(--p-primary-100) 70%, var(--p-content-background))",
      "--p-datatable-border-color": "var(--p-content-border-color)",
    },
  },
};
const columnPt = {
  headerCell: {
    class: "whitespace-nowrap px-1 py-1 text-sm",
    style: {
      borderTop: "0",
      borderRight: "0",
      borderLeft: "0",
      borderBottom: "1px solid var(--p-content-border-color)",
      fontWeight: "400",
    },
  },
  bodyCell: {
    class: "px-1 py-1 text-sm",
    style: {
      borderTop: "0",
      borderRight: "0",
      borderLeft: "0",
      borderBottom: "1px solid var(--p-content-border-color)",
    },
  },
};

watch(
  () => optionsQuery.data.value,
  (value) => {
    if (!value) return;
    initialMonthValue.value = `${value.year}-${String(value.month).padStart(2, "0")}`;
    if (!selectedMonth.value) selectedMonth.value = initialMonthValue.value;
  },
  { immediate: true },
);
watch(
  () => [
    route.query.month,
    route.query.search,
    route.query.reason,
    route.query.type,
    route.query.category,
  ],
  () => {
    selectedMonth.value = queryString(route.query.month);
    search.value = queryString(route.query.search);
    reason.value = queryString(route.query.reason) || undefined;
    type.value = queryString(route.query.type) || undefined;
    category.value = queryString(route.query.category) || undefined;
  },
);
watch(
  () => listQuery.data.value,
  (result) => {
    if (!result || page.value <= totalPages.value) return;
    void router.replace({
      query: {
        ...route.query,
        page: totalPages.value > 1 ? String(totalPages.value) : undefined,
      },
    });
  },
);

function applyFilters() {
  void router.replace({
    query: {
      ...route.query,
      month: selectedMonth.value || currentMonthValue.value || undefined,
      search: search.value.trim() || undefined,
      actorId: undefined,
      reason: reason.value,
      type: type.value,
      category: category.value,
      from: undefined,
      to: undefined,
      page: undefined,
    },
  });
}

function moveMonth(offset: -1 | 1) {
  const total = month.value.year * 12 + month.value.month - 1 + offset;
  const year = Math.floor(total / 12);
  const monthNumber = (total % 12) + 1;
  const value = `${year}-${String(monthNumber).padStart(2, "0")}`;
  if (!monthOptions.value.some((option) => option.value === value)) return;
  selectedMonth.value = value;
  applyFilters();
}

function canMoveMonth(offset: -1 | 1) {
  const total = month.value.year * 12 + month.value.month - 1 + offset;
  const current = options.value.year * 12 + options.value.month - 1;
  return total >= current - 11 && total <= current;
}

function openCreate() {
  if (optionsQuery.isLoading.value || optionsQuery.isError.value) return;
  actionError.value = "";
  editing.value = null;
  editorVisible.value = true;
}

defineExpose({ openCreate });

function openEdit(item: WriteoffResponseHttpDto) {
  actionError.value = "";
  editing.value = item;
  editorVisible.value = true;
}

function handleRowClick(event: { data: WriteoffResponseHttpDto }) {
  if (event.data.canEdit) openEdit(event.data);
}

function writeoffRowClass(item: WriteoffResponseHttpDto) {
  return item.canEdit ? "cursor-pointer" : undefined;
}

function setEditorVisible(visible: boolean) {
  editorVisible.value = visible;
  if (!visible) editing.value = null;
}

async function save(payload: {
  id: string | null;
  items: Array<WriteoffRowHttpDto | UpdateWriteoffHttpDto>;
}) {
  saving.value = true;
  actionError.value = "";
  try {
    if (payload.id) await updateRow(payload.id, payload.items[0]! as UpdateWriteoffHttpDto);
    else await createRows({ items: payload.items as WriteoffRowHttpDto[] });
    editorVisible.value = false;
    editing.value = null;
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : "Не удалось сохранить списание.";
  } finally {
    saving.value = false;
  }
}

function confirmDelete(item: WriteoffResponseHttpDto) {
  if (!item.canDelete || saving.value || deleting.value) return;
  actionError.value = "";
  deleteTarget.value = item;
  deleteVisible.value = true;
}

async function remove() {
  if (!deleteTarget.value) return;
  deleting.value = true;
  actionError.value = "";
  try {
    await deleteRow(deleteTarget.value.id);
    deleteVisible.value = false;
    editorVisible.value = false;
    editing.value = null;
    deleteTarget.value = null;
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : "Не удалось удалить списание.";
  } finally {
    deleting.value = false;
  }
}

function openExportDialog() {
  if (!props.canExportPdf) return;
  exportError.value = "";
  exportFrom.value = new Date(month.value.year, month.value.month - 1, 1);
  const monthEnd = new Date(month.value.year, month.value.month, 0);
  exportTo.value = monthEnd > maximumExportDate.value ? maximumExportDate.value : monthEnd;
  exportVisible.value = true;
}

async function downloadSelectedPeriod() {
  if (!props.canExportPdf || !exportFrom.value || !exportTo.value || !canDownloadPdf.value) return;
  downloading.value = true;
  exportError.value = "";
  const from = exportDateValue(exportFrom.value);
  const to = exportDateValue(exportTo.value);
  try {
    const blob = await downloadPdf(from, to);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `spisaniya-${from}-po-${to}.pdf`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    exportVisible.value = false;
  } catch (error) {
    exportError.value = error instanceof Error ? error.message : "Не удалось скачать PDF.";
  } finally {
    downloading.value = false;
  }
}

function handlePageChange(event: { page: number; rows: number }) {
  setPageSize(event.rows);
  void router.replace({ query: { ...route.query, page: String(event.page + 1) } });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeZone: options.value.timeZone,
  }).format(new Date(value));
}

function monthLabel(year: number, monthNumber: number, timeZone: string) {
  const label = new Intl.DateTimeFormat("ru-RU", { month: "long", timeZone }).format(
    new Date(Date.UTC(year, monthNumber - 1, 1, 12)),
  );
  return `${label.charAt(0).toLocaleUpperCase("ru-RU")}${label.slice(1)} ${year}`;
}

function venueToday(timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date());
  const year = Number(parts.find(({ type }) => type === "year")?.value);
  const monthNumber = Number(parts.find(({ type }) => type === "month")?.value);
  const day = Number(parts.find(({ type }) => type === "day")?.value);
  return new Date(year, monthNumber - 1, day);
}

function exportDateValue(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function parseMonth(value: string) {
  const match = /^(\d{4})-(\d{2})$/u.exec(value);
  return match ? { year: Number(match[1]), month: Number(match[2]) } : { year: 0, month: 1 };
}

function queryString(value: unknown) {
  return typeof value === "string" ? value : "";
}

function reasonLabel(value: string) {
  return (
    {
      EXPIRATION: "Истёк срок годности",
      SPOILAGE: "Порча / нарушение хранения",
      SPILLAGE: "Пролив / просыпание",
      DAMAGE: "Бой / повреждение упаковки",
      PREPARATION_ERROR: "Ошибка приготовления",
      GUEST_RETURN: "Возврат гостя / претензия",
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

function typeLabel(value: string) {
  return (
    {
      INGREDIENT: "Ингредиент",
      PREPARATION: "Полуфабрикат",
      GARNISH: "Гарнир",
      COCKTAIL: "Коктейль",
    }[value] ?? value
  );
}

const emptyOptions: WriteoffOptionsHttpDto = {
  units: [],
  reasons: [],
  categories: [],
  timeZone: "UTC",
  year: 0,
  month: 1,
};
const paginatorPt = {
  root: {
    class: "mobile-single-row-paginator !flex-nowrap gap-1 border-0 bg-transparent p-0 text-sm",
  },
  content: { class: "!flex-nowrap" },
  first: { class: "!h-8 !w-8 !min-w-8 shrink-0 text-xs" },
  prev: { class: "!h-8 !w-8 !min-w-8 shrink-0 text-xs" },
  page: { class: "!h-8 !w-8 !min-w-8 shrink-0 text-xs" },
  next: { class: "!h-8 !w-8 !min-w-8 shrink-0 text-xs" },
  last: { class: "!h-8 !w-8 !min-w-8 shrink-0 text-xs" },
  pcRowPerPageDropdown: {
    root: { class: "!h-8" },
    label: { class: "!text-xs" },
  },
};
</script>

<style scoped>
:deep(.writeoffs-table .writeoffs-spacer-column) {
  width: 10px;
  min-width: 10px;
  max-width: 10px;
}

@media (min-width: 48rem) {
  :deep(.writeoffs-table .writeoffs-spacer-column) {
    width: 30px;
    min-width: 30px;
    max-width: 30px;
  }
}
</style>
