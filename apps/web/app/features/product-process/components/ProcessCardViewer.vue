<template>
  <div class="process-card-view flex min-h-0 flex-1 flex-col">
    <div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-3 [scrollbar-gutter:stable]">
      <LoadingIndicator v-if="loading" />
      <AppMessage v-else-if="error" severity="error" :closable="false">{{ error }}</AppMessage>
      <template v-else-if="card">
        <AppMessage
          v-if="
            card.draft.ingredients?.some(
              (row) =>
                !row.amount ||
                !row.netAmount ||
                !['г', 'кг'].includes(row.unit) ||
                !['г', 'кг'].includes(row.netUnit) ||
                row.netNeedsReview,
            )
          "
          severity="warn"
          :closable="false"
        >
          Проверьте брутто и нетто ингредиентов в граммах или килограммах в редакторе ТК.
        </AppMessage>
        <AppMessage
          v-if="
            card.draft.operations.some((operation) =>
              operation.inputs.some((input) => input.needsReview),
            )
          "
          severity="warn"
          :closable="false"
        >
          Количество ингредиента изменилось. Проверьте количества входов операций в редакторе ТК.
        </AppMessage>
        <AppMessage
          v-if="card.draft.reviewOrigin === 'process' || card.draft.reviewOrigin === 'both'"
          severity="warn"
          :closable="false"
        >
          <div>
            Технологическая карта изменилась. Проверьте описание приготовления.
            <button
              v-if="canManage"
              type="button"
              class="inline-message-action ml-1 cursor-pointer text-[var(--p-primary-color)] hover:underline focus-visible:underline disabled:opacity-60"
              :disabled="reviewSaving"
              @click="acknowledgeReview"
            >
              Проверено
            </button>
          </div>
          <p v-if="reviewError">{{ reviewError }}</p>
        </AppMessage>
        <template v-if="content">
          <section>
            <h3 class="mb-1 rounded-md bg-surface-100 py-1.5 text-sm font-semibold">
              Исходный продукт
            </h3>
            <div class="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3">
              <div
                v-for="(item, index) in sourceIngredients"
                :key="index"
                class="col-span-3 grid grid-cols-subgrid border-b border-[var(--p-content-border-color)] py-2 text-sm"
              >
                <span class="min-w-0 truncate">{{ item.name }}</span>
                <span class="whitespace-nowrap">{{ item.gross }}</span>
                <span class="whitespace-nowrap">{{ item.net }}</span>
              </div>
            </div>
            <p v-if="content.output" class="py-2 text-right text-sm">
              <strong>Итоговый выход:</strong> {{ content.output.amount }} {{ content.output.unit }}
            </p>
          </section>
          <section v-if="sourceGarnishes.length">
            <h3 class="mb-1 rounded-md bg-surface-100 py-1.5 text-sm font-semibold">Гарниры</h3>
            <div
              v-for="(item, index) in sourceGarnishes"
              :key="index"
              class="flex justify-between gap-3 border-b border-[var(--p-content-border-color)] py-2 text-sm"
            >
              <span>{{ item.name }}</span
              ><span>{{ item.quantity }}</span>
            </div>
          </section>
          <section class="flex flex-col gap-3">
            <h3 class="rounded-md bg-surface-100 py-1.5 text-sm font-semibold">Операции</h3>
            <div
              v-for="(operation, index) in content.operations"
              :key="index"
              class="flex flex-col gap-2 rounded-lg border border-[var(--p-content-border-color)] p-3 text-sm"
            >
              <h4 class="font-semibold">{{ index + 1 }}. {{ operation.name }}</h4>
              <p v-if="operation.description" class="whitespace-pre-line">
                {{ operation.description }}
              </p>
              <div v-for="group in flowGroups" :key="group.key">
                <template v-if="operation[group.key].length">
                  <p class="font-semibold">{{ group.label }}</p>
                  <p v-for="row in operation[group.key]" :key="row.id" class="text-color-secondary">
                    {{ row.name }} — {{ row.amount }} {{ row.unit }}
                  </p>
                </template>
              </div>
              <div class="text-color-secondary">
                <p v-for="line in operationEfficiency(operation).percentages" :key="line">
                  {{ line }}
                </p>
              </div>
              <AppMessage
                v-if="operationEfficiency(operation).notice"
                severity="warn"
                :closable="false"
              >
                {{ operationEfficiency(operation).notice }}
              </AppMessage>
            </div>
          </section>
          <section v-if="remaining.length">
            <h3 class="mb-1 rounded-md bg-surface-100 py-1.5 text-sm font-semibold">
              Неиспользованные остатки
            </h3>
            <div
              v-for="row in remaining"
              :key="row.key"
              class="flex justify-between gap-3 py-1 text-sm"
            >
              <span>{{ row.name }}</span
              ><span>{{ row.amount }} {{ row.unit }}</span>
            </div>
          </section>
          <section>
            <h3 class="mb-1 rounded-md bg-surface-100 py-1.5 text-sm font-semibold">
              Пищевая ценность на 100 г
            </h3>
            <p class="text-sm">{{ nutritionText }}</p>
          </section>
          <section v-if="allWaste.length">
            <h3 class="mb-1 rounded-md bg-surface-100 py-1.5 text-sm font-semibold">
              Отходы от всех операций
            </h3>
            <div
              v-for="(row, index) in allWaste"
              :key="index"
              class="flex justify-between gap-3 py-1 text-sm"
            >
              <span>{{ row.name }}</span
              ><span>{{ row.amount }} {{ row.unit }}</span>
            </div>
          </section>
          <section v-if="content.saleConditions">
            <h3 class="mb-1 rounded-md bg-surface-100 py-1.5 text-sm font-semibold">
              Условия реализации
            </h3>
            <p class="whitespace-pre-line text-sm">
              {{ saleConditionsText(content.saleConditions) }}
            </p>
          </section>
        </template>
      </template>
      <template v-else>
        <p class="text-sm text-color-secondary">Технологическая карта ещё не создана.</p>
      </template>
    </div>
    <Teleport defer :to="'#process-card-footer-' + productId">
      <div class="flex shrink-0 flex-col gap-2">
        <AppMessage v-if="pdfError" class="w-full" severity="error" :closable="false">{{
          pdfError
        }}</AppMessage>
        <div class="flex flex-nowrap items-center justify-end gap-2">
          <Button
            label="Вернуться"
            size="small"
            severity="secondary"
            variant="outlined"
            @click="emit('back')"
          />
          <div v-if="card && !loading && !error && canExport">
            <Button
              label="Скачать"
              :icon="pdfDialog ? 'pi pi-chevron-down' : 'pi pi-chevron-up'"
              icon-pos="right"
              size="small"
              severity="secondary"
              variant="outlined"
              :loading="downloading"
              :aria-expanded="pdfDialog"
              aria-haspopup="true"
              @click="pdfMenu?.toggle($event)"
            />
            <Menu
              ref="pdfMenu"
              :model="pdfOptions"
              popup
              aria-label="Формат PDF"
              class="min-w-56"
              :pt="{
                list: { class: 'max-h-80 overflow-y-auto' },
                itemContent: { class: 'text-xs' },
                itemLink: { class: '!justify-center' },
                itemLabel: {
                  class: 'text-center text-xs',
                  style: { fontFamily: 'inherit', fontSize: '0.75rem' },
                },
              }"
              @show="pdfDialog = true"
              @hide="pdfDialog = false"
            />
          </div>
          <Button
            v-if="card && !loading && !error && canManage"
            label="Редактировать"
            size="small"
            severity="secondary"
            variant="outlined"
            @click="emit('edit')"
          />
          <Button
            v-if="!card && !loading && !error && canManage"
            label="Создать технологическую карту"
            size="small"
            @click="emit('edit')"
          />
        </div>
      </div>
    </Teleport>
  </div>
</template>
<script setup lang="ts">
import { saleConditionsText } from "../utils/sale-conditions";
import { computed, ref, watch } from "vue";
import Menu from "primevue/menu";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { useProductProcess } from "../composables/useProductProcess";
import { baseAmount, operationEfficiency, unitFactor } from "../utils/balance";
import type { ProcessCard, ProcessDraft } from "../types";

const flowGroups = [
  { key: "inputs", label: "Входы" },
  { key: "outputs", label: "Выходы" },
  { key: "waste", label: "Отходы" },
] as const;
type Snapshot = ProcessDraft & {
  components?: Array<{ productId: string; name: string; amount: string; unit: string }>;
  garnishes?: Array<{ productId: string; name: string; amount: string; unit: string }>;
  product?: { name: string; technology?: string | null };
};
const props = defineProps<{
  companyId: string;
  venueId: string;
  productId: string;
  canManage: boolean;
  canExport: boolean;
  ingredients: Array<{ name: string; quantity: string }>;
  flowIngredients: Array<{ id: string; name: string; amount: string; unit: string }>;
  garnishes?: Array<{ name: string; quantity: string }>;
  technology?: string;
}>();
const emit = defineEmits<{ edit: []; back: [] }>();
const api = useProductProcess();
const identity = useIdentityFlow();
const card = ref<ProcessCard | null>(null);
const reviewSaving = ref(false);
const reviewError = ref("");
async function acknowledgeReview() {
  reviewSaving.value = true;
  reviewError.value = "";
  try {
    card.value = await api.acknowledge(url.value, "process");
  } catch (reason) {
    reviewError.value =
      reason instanceof Error ? reason.message : "Не удалось подтвердить проверку.";
  } finally {
    reviewSaving.value = false;
  }
}
const loading = ref(false);
const downloading = ref(false);
const pdfDialog = ref(false);
const pdfError = ref("");
const pdfMenu = ref<InstanceType<typeof Menu> | null>(null);
const pdfOptions = computed(() => [
  { label: "Скачать ТК", command: () => void downloadPdf("classic") },
  { label: "Скачать СК", command: () => void downloadPdf("detailed") },
]);
const error = ref("");
const url = computed(() => api.path(props.companyId, props.venueId, props.productId));
const content = computed<Snapshot | null>(() => card.value?.draft ?? null);
const nutritionText = computed(() => {
  const values = content.value?.classicDetails;
  return [
    ["Белки", values?.protein, "г"],
    ["Жиры", values?.fat, "г"],
    ["Углеводы", values?.carbohydrates, "г"],
    ["Калории", values?.calories, "ккал"],
  ]
    .map(([label, value, unit]) => `${label}: ${value ? value + " " + unit : "—"}`)
    .join(" · ");
});
const sourceIngredients = computed(() =>
  content.value?.ingredients?.length
    ? content.value.ingredients.map((item) => ({
        name: item.name,
        gross: `Брутто — ${item.amount} ${item.unit}`,
        net: `Нетто — ${item.netAmount || "—"} ${item.netUnit}`,
      }))
    : props.ingredients.map((item) => ({ name: item.name, gross: item.quantity, net: "" })),
);
const sourceGarnishes = computed(() =>
  content.value?.ingredients?.length ? [] : (props.garnishes ?? []),
);
const remaining = computed(() => {
  if (!content.value) return [];
  const draft = content.value;
  const originals = draft.ingredients?.length
    ? draft.ingredients.map((row) => ({
        id: row.id,
        name: row.name,
        amount: row.netAmount,
        unit: row.netUnit,
        kind: "ingredient",
      }))
    : props.flowIngredients.map((row) => ({ ...row, kind: "ingredient" }));
  const outputs = draft.operations.flatMap((op) =>
    op.outputs.map((row) => ({ ...row, kind: "output" })),
  );
  const inputs = draft.operations.flatMap((op) => op.inputs);
  return [...originals, ...outputs].flatMap((row) => {
    if (row.kind === "output" && row.id === draft.finalOutputId) return [];
    const used = inputs
      .filter((input) => input.source?.kind === row.kind && input.source.id === row.id)
      .reduce((sum, input) => {
        if (input.unit === row.unit) return sum + Number(input.amount.replace(",", "."));
        const target = unitFactor(row.unit);
        const source = unitFactor(input.unit);
        const amount = baseAmount(input.amount, input.unit);
        return target && source?.kind === target.kind && amount !== undefined
          ? sum + amount / target.factor
          : sum;
      }, 0);
    const amount = Math.round((Number(row.amount.replace(",", ".")) - used) * 1000) / 1000;
    return Number.isFinite(amount) && amount > 0
      ? [{ ...row, key: row.kind + ":" + row.id, amount }]
      : [];
  });
});
const allWaste = computed(() =>
  (content.value?.operations ?? []).flatMap((operation) =>
    operation.waste.filter((row) => row.name && row.amount && row.unit),
  ),
);
let generation = 0;
async function load(): Promise<void> {
  const current = ++generation;
  loading.value = true;
  error.value = "";
  try {
    const result = await api.request(url.value);
    if (current === generation) card.value = result;
  } catch (cause) {
    if (current === generation)
      error.value = cause instanceof Error ? cause.message : "Не удалось загрузить карту.";
  } finally {
    if (current === generation) loading.value = false;
  }
}
watch(url, () => void load(), { immediate: true });
async function downloadPdf(format: "classic" | "detailed"): Promise<void> {
  downloading.value = true;
  pdfError.value = "";
  try {
    const exportUrl = `/api/v1/organizations/companies/${props.companyId}/venues/${props.venueId}/exports/products/${props.productId}/process-card/pdf`;
    const response = await identity.apiFetch(`${exportUrl}?format=${format}`, {
      credentials: "include",
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        message?: string;
        detail?: string;
      } | null;
      throw new Error(body?.detail || body?.message || "Не удалось скачать PDF.");
    }
    const objectUrl = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = "technological-card.pdf";
    link.click();
    pdfDialog.value = false;
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch (cause) {
    pdfError.value = cause instanceof Error ? cause.message : "Не удалось скачать PDF.";
  } finally {
    downloading.value = false;
  }
}
</script>

<style scoped>
@media (min-width: 40rem) and (prefers-reduced-motion: no-preference) {
  .process-card-view {
    animation: reveal-process-card 180ms ease 60ms both;
  }
}

@keyframes reveal-process-card {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}
</style>
