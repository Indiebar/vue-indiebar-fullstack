<template>
  <section class="w-full min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2">
    <header class="flex items-center gap-2">
      <i class="pi pi-calculator text-sm text-primary" aria-hidden="true" />
      <h2 class="min-w-0 flex-1 text-sm font-semibold">Калькулятор себестоимости</h2>
      <Button
        :icon="collapsed ? 'pi pi-chevron-down' : 'pi pi-chevron-up'"
        :aria-label="collapsed ? 'Развернуть калькулятор' : 'Свернуть калькулятор'"
        :aria-expanded="!collapsed"
        size="small"
        severity="secondary"
        variant="text"
        class="workspace-action-icon-button"
        @click="collapsed = !collapsed"
      />
    </header>

    <Transition name="dashboard-collapse">
      <div v-if="!collapsed" class="dashboard-collapse">
        <div class="space-y-3">
          <div>
            <FloatLabel variant="on">
              <AutoComplete
                v-model="selectedProduct"
                input-id="cost-calculator-product"
                :suggestions="suggestions"
                option-label="name"
                show-clear
                size="small"
                class="w-full"
                fluid
                :force-selection="false"
                :delay="250"
                :min-length="2"
                :loading="searchLoading"
                :show-empty-message="searchLoading || searchHasNoResults"
                @update:model-value="updateProductSearch"
                @item-select="selectProduct"
                @clear="clearProduct"
              >
                <template #empty>
                  <LoadingIndicator v-if="searchLoading" class="w-auto" />
                  <AppMessage v-else-if="searchHasNoResults" severity="secondary" :closable="false">
                    По вашему запросу ничего не найдено
                  </AppMessage>
                </template>
              </AutoComplete>
              <label for="cost-calculator-product" class="text-xs"
                >Коктейль, заготовка или гарнир</label
              >
            </FloatLabel>
          </div>

          <AppMessage v-if="searchError" severity="error" :closable="false">
            {{ searchError }}
          </AppMessage>
          <AppMessage v-if="loadError" severity="error" :closable="false">
            Не удалось загрузить техкарту. Перезагрузите страницу и выберите продукт снова.
          </AppMessage>
          <AppMessage v-if="mutationError" severity="error" :closable="false">
            {{ mutationError }}
          </AppMessage>
          <LoadingIndicator v-if="recipeQuery.isLoading.value" />

          <template v-if="recipe">
            <div class="min-w-0">
              <div class="cost-calculator-rows text-sm">
                <div
                  class="cost-calculator-grid cost-calculator-header text-xs text-color-secondary"
                  :class="{ 'cost-calculator-grid-with-sum': hasCalculated }"
                >
                  <span>Ингредиент</span>
                  <span>Цена</span>
                  <span>Ед. изм.</span>
                  <span v-if="hasCalculated">Сумма</span>
                </div>
                <div v-if="tableRows.length === 0" class="py-2 text-xs text-color-secondary">
                  В техкарте нет ингредиентов.
                </div>
                <template v-for="data in tableRows" :key="data.key">
                  <div
                    class="cost-calculator-grid cost-calculator-row"
                    :class="{ 'cost-calculator-grid-with-sum': hasCalculated }"
                  >
                    <div class="cost-calculator-item min-w-0">
                      <div class="flex min-w-0 items-center gap-1">
                        <span
                          class="min-w-0 truncate"
                          :class="data.kind === 'ISSUE' ? 'text-color-secondary' : 'font-normal'"
                          :title="data.name"
                        >
                          {{ data.name }}
                        </span>
                        <AppTag
                          v-if="resultLine(data.key)?.estimated"
                          value="Оценка"
                          severity="secondary"
                          class="shrink-0"
                        />
                        <span
                          v-if="data.kind === 'QUICK_GARNISH'"
                          class="cost-calculator-mobile-amount shrink-0 text-xs text-color-secondary"
                        >
                          {{ garnishAmount(data) }}
                        </span>
                        <Button
                          v-if="data.kind === 'QUICK_GARNISH' || unsupportedIngredient(data)"
                          icon="pi pi-chevron-down"
                          :aria-label="`Выбрать способ расчёта: ${data.name}`"
                          aria-haspopup="true"
                          size="small"
                          severity="secondary"
                          variant="text"
                          class="cost-calculator-mode-button shrink-0"
                          @click="openCalculationMenu($event, data)"
                        />
                        <span
                          v-else-if="data.amount !== null"
                          class="cost-calculator-mobile-amount shrink-0 text-xs text-color-secondary"
                        >
                          {{ formatAmount(data.amount) }} {{ data.unit?.label }}
                        </span>
                        <span
                          v-else
                          class="cost-calculator-mobile-amount shrink-0 text-xs text-color-secondary"
                        >
                          —
                        </span>
                      </div>
                      <template v-if="data.kind === 'QUICK_GARNISH'">
                        <span
                          class="cost-calculator-desktop-amount block text-xs text-color-secondary"
                        >
                          {{ garnishAmount(data) }}
                        </span>
                      </template>
                      <span
                        v-else-if="data.amount !== null"
                        class="cost-calculator-desktop-amount block text-xs text-color-secondary"
                      >
                        {{ formatAmount(data.amount) }} {{ data.unit?.label }}
                      </span>
                      <span
                        v-else
                        class="cost-calculator-desktop-amount block text-xs text-color-secondary"
                        >—</span
                      >
                      <span
                        v-if="data.kind === 'ISSUE'"
                        class="block truncate text-xs text-color-secondary"
                        :title="data.issue"
                      >
                        {{ data.issue }}
                      </span>
                    </div>
                    <div class="cost-calculator-price min-w-0">
                      <span
                        v-if="hasPriceInput(data)"
                        class="cost-calculator-mobile-label mb-1 text-xs text-color-secondary"
                        >Цена</span
                      >
                      <InputNumber
                        v-if="data.kind === 'INGREDIENT' && ingredientMode(data) === 'UNIT_PRICE'"
                        v-model="ingredientInputs[data.key]!.unitPrice"
                        :aria-label="`Цена: ${data.name}`"
                        size="small"
                        :min="0"
                        :min-fraction-digits="0"
                        :max-fraction-digits="2"
                        locale="ru-RU"
                        class="w-[110px] max-w-full"
                        @input="updateIngredientPrice(data.key, 'unitPrice', $event.value)"
                      />
                      <InputNumber
                        v-else-if="
                          data.kind === 'INGREDIENT' && ingredientMode(data) === 'ESTIMATE'
                        "
                        v-model="ingredientInputs[data.key]!.estimatedCost"
                        :aria-label="`Примерная стоимость: ${data.name}`"
                        size="small"
                        :min="0"
                        :min-fraction-digits="0"
                        :max-fraction-digits="2"
                        locale="ru-RU"
                        :invalid="calculationAttempted && ingredientEstimateInvalid(data)"
                        class="w-[110px] max-w-full"
                        @input="updateIngredientPrice(data.key, 'estimatedCost', $event.value)"
                      />
                      <InputNumber
                        v-else-if="quickUnitPriceEnabled(data)"
                        :model-value="quickInputPrice(data)"
                        :aria-label="`Цена: ${data.name}`"
                        size="small"
                        :min="0"
                        :min-fraction-digits="0"
                        :max-fraction-digits="2"
                        locale="ru-RU"
                        class="w-[110px] max-w-full"
                        @input="
                          updateQuickInputPrice(
                            data,
                            typeof $event.value === 'number' ? $event.value : null,
                          )
                        "
                        @update:model-value="updateQuickInputPrice(data, $event)"
                      />
                      <InputNumber
                        v-else-if="quickEstimateEnabled(data)"
                        :model-value="quickInputPrice(data)"
                        :aria-label="`Примерная цена: ${data.name}`"
                        size="small"
                        :min="0"
                        :min-fraction-digits="0"
                        :max-fraction-digits="2"
                        locale="ru-RU"
                        class="w-[110px] max-w-full"
                        @input="
                          updateQuickInputPrice(
                            data,
                            typeof $event.value === 'number' ? $event.value : null,
                          )
                        "
                        @update:model-value="updateQuickInputPrice(data, $event)"
                      />
                      <span v-else />
                    </div>
                    <div class="cost-calculator-price-unit min-w-0">
                      <span
                        v-if="hasPriceUnitInput(data)"
                        class="cost-calculator-mobile-label mb-1 text-xs text-color-secondary"
                        >Ед. изм.</span
                      >
                      <InputText
                        v-if="data.kind === 'INGREDIENT' && ingredientMode(data) === 'UNIT_PRICE'"
                        :model-value="priceUnitLabel(ingredientInputs[data.key]?.priceUnitId)"
                        :aria-label="`Единица измерения цены: ${data.name}`"
                        size="small"
                        readonly
                        class="w-[90px] max-w-full"
                      />
                      <InputText
                        v-else-if="quickUnitPriceEnabled(data)"
                        :model-value="priceUnitLabel(quickPriceUnitId(data))"
                        :aria-label="`Единица измерения цены: ${data.name}`"
                        size="small"
                        readonly
                        class="w-[90px] max-w-full"
                      />
                      <span v-else />
                    </div>
                    <div
                      v-if="hasCalculated"
                      class="cost-calculator-sum flex min-w-0 items-center justify-start whitespace-nowrap"
                    >
                      <span class="cost-calculator-mobile-label mb-1 text-xs text-color-secondary"
                        >Сумма</span
                      >
                      <Skeleton
                        v-if="recalculating && showResultValue(data)"
                        width="6rem"
                        height="2rem"
                      />
                      <InputNumber
                        v-else-if="showResultValue(data)"
                        :model-value="resultLine(data.key)?.cost ?? null"
                        :aria-label="`Сумма: ${data.name}`"
                        size="small"
                        readonly
                        locale="ru-RU"
                        :min-fraction-digits="2"
                        :max-fraction-digits="2"
                        class="w-24"
                      />
                    </div>
                  </div>
                </template>
              </div>
              <Menu
                ref="quickGarnishMenu"
                :model="calculationMenuItems"
                popup
                class="min-w-48"
                :pt="{ itemContent: { class: 'text-sm' }, itemLabel: { class: 'text-sm' } }"
              />
            </div>

            <div
              class="flex flex-wrap items-start gap-3 border-t border-[var(--p-content-border-color)] pt-2"
            >
              <div v-if="hasCalculated" class="flex min-w-0 flex-wrap items-start gap-3">
                <div class="text-sm font-semibold" :aria-busy="recalculating">
                  <p class="flex min-h-8 items-center gap-1">
                    Себестоимость:
                    <span class="flex w-24 shrink-0 items-center">
                      <Skeleton v-if="recalculating" width="100%" height="1rem" />
                      <template v-else-if="result"
                        >{{ result.hasEstimates ? "≈ " : ""
                        }}{{ displayPrice(result.totalCost) }} ₽</template
                      >
                      <template v-else>—</template>
                    </span>
                  </p>
                  <template v-if="markup !== null">
                    <p class="flex min-h-8 items-center gap-1">
                      С наценкой:
                      <span class="flex w-24 shrink-0 items-center">
                        <Skeleton v-if="recalculating" width="100%" height="1rem" />
                        <template v-else-if="result"
                          >{{ result.hasEstimates ? "≈ " : ""
                          }}{{ displayPrice(result.totalCost, markup) }} ₽</template
                        >
                        <template v-else>—</template>
                      </span>
                    </p>
                    <p class="flex min-h-8 items-center gap-1">
                      Маржа:
                      <span class="flex w-24 shrink-0 items-center">
                        <Skeleton v-if="recalculating" width="100%" height="1rem" />
                        <template v-else-if="result"
                          >{{ result.hasEstimates && result.totalCost !== 0 ? "≈ " : ""
                          }}{{ marginPercent(result.totalCost, markup) }}</template
                        >
                        <template v-else>—</template>
                      </span>
                    </p>
                  </template>
                </div>
                <div class="flex min-h-8 flex-wrap items-center gap-2">
                  <FloatLabel variant="on">
                    <InputNumber
                      :model-value="markup"
                      input-id="cost-calculator-markup"
                      size="small"
                      :min="0"
                      :max="10000"
                      :min-fraction-digits="0"
                      :max-fraction-digits="2"
                      suffix=" %"
                      locale="ru-RU"
                      class="w-24"
                      @input="updateMarkupInput"
                      @update:model-value="markup = $event"
                    />
                    <label for="cost-calculator-markup" class="text-xs">Наценка</label>
                  </FloatLabel>
                  <div class="flex items-center gap-2">
                    <Checkbox
                      v-model="noRounding"
                      input-id="cost-calculator-no-rounding"
                      binary
                      size="small"
                    />
                    <label for="cost-calculator-no-rounding" class="text-xs">Не округлять</label>
                  </div>
                </div>
              </div>
              <Button
                :label="hasCalculated ? 'Сбросить' : 'Рассчитать'"
                size="small"
                class="ml-auto shrink-0"
                :loading="calculateMutation.isPending.value && !hasCalculated"
                :disabled="calculateMutation.isPending.value && !hasCalculated"
                @click="hasCalculated ? resetCalculation() : calculate()"
              />
            </div>
          </template>
        </div>
      </div>
    </Transition>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useQuery, useMutation } from "@tanstack/vue-query";
import type {
  CostCalculationRequestDto,
  CostCalculationResponseDto,
  CostCalculatorProductResponseDto,
  CostCalculatorRecipeResponseDto,
  CostCalculatorIngredientInputDto,
  CostCalculatorQuickGarnishDto,
} from "@indiebar/api-client";
import {
  productsControllerCalculateCost,
  productsControllerGetCostCalculatorRecipe,
} from "@indiebar/api-client/products";
import Menu from "primevue/menu";
import Skeleton from "primevue/skeleton";
import type { Workspace } from "~/types/user-workspaces";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import {
  useWorkspaceProductSearch,
  type WorkspaceSearchItem,
} from "../composables/useWorkspaceProductSearch";
import { requestApi } from "~/utils/api-response";

const props = defineProps<{ workspace: Workspace }>();
const collapsed = ref(false);
const identity = useIdentityFlow();
const calculatorProductTypes = ["COCKTAIL", "PREPARATION", "GARNISH"] as const;
const { debouncedSearch, productQuery, searchText } = useWorkspaceProductSearch(
  () => props.workspace,
  { types: calculatorProductTypes },
);
type SearchItem = WorkspaceSearchItem;
type IngredientRow = {
  key: string;
  name: string;
  amount: number;
  unit: CostCalculatorProductResponseDto["components"][number]["unit"];
  kind: "INGREDIENT";
};
type IssueRow = {
  key: string;
  name: string;
  amount: number | null;
  unit: IngredientRow["unit"] | null;
  issue: string;
  kind: "ISSUE";
};
type QuickGarnishRow = { key: string; id: string; name: string; kind: "QUICK_GARNISH" };
type ComponentRow = IngredientRow | IssueRow;
type CalculatorTableRow = ComponentRow | QuickGarnishRow;
type TemporaryIngredient = {
  mode?: "UNIT_PRICE" | "ESTIMATE" | "OMIT";
  priceUnitId?: string;
  unitPrice?: number;
  estimatedCost?: number;
};
type TemporaryQuickGarnish = {
  mode?: "UNIT_PRICE" | "ESTIMATE" | "OMIT";
  amount?: number;
  unitId?: string;
  unitPrice?: number;
  priceUnitId?: string;
};

const selectedProduct = ref<SearchItem | string | null>(null);
const selectedId = ref("");
const quickGarnishMenu = ref<InstanceType<typeof Menu> | null>(null);
const activeCalculationMenu = ref<{ kind: "INGREDIENT" | "QUICK_GARNISH"; id: string } | null>(
  null,
);
const calculationMenuItems = computed(() =>
  activeCalculationMenu.value?.kind === "QUICK_GARNISH"
    ? [
        ...(requiresGarnishEstimate(activeCalculationMenu.value.id)
          ? []
          : [{ label: "Цена за ед. изм.", command: () => setQuickGarnishMode("UNIT_PRICE") }]),
        { label: "Примерная цена", command: () => setQuickGarnishMode("ESTIMATE") },
        { label: "Не учитывать", command: () => setQuickGarnishMode("OMIT") },
      ]
    : [
        { label: "Примерная стоимость", command: () => setIngredientMode("ESTIMATE") },
        { label: "Не учитывать", command: () => setIngredientMode("OMIT") },
      ],
);
const suggestions = computed(() => {
  if (searchText.value.trim() !== debouncedSearch.value) return [];
  return (productQuery.data.value?.items ?? []).filter(
    (item) =>
      item.scope === "VENUE" &&
      item.venueId === props.workspace.venue.id &&
      ["COCKTAIL", "PREPARATION", "GARNISH"].includes(item.type),
  );
});
const searchLoading = computed(
  () =>
    searchText.value.trim().length >= 2 &&
    (searchText.value.trim() !== debouncedSearch.value || productQuery.isFetching.value),
);
const searchHasNoResults = computed(
  () =>
    searchText.value.trim().length >= 2 &&
    searchText.value.trim() === debouncedSearch.value &&
    productQuery.isSuccess.value &&
    !productQuery.isFetching.value &&
    !productQuery.isError.value &&
    suggestions.value.length === 0,
);
const searchError = computed(() => {
  if (!productQuery.isError.value) return "";
  const error = productQuery.error.value;
  return error instanceof Error ? error.message : "Не удалось выполнить поиск продукции.";
});
const ingredientInputs = ref<Record<string, TemporaryIngredient>>({});
const quickInputs = ref<Record<string, TemporaryQuickGarnish>>({});
const calculationAttempted = ref(false);
const result = ref<CostCalculationResponseDto | null>(null);
const hasCalculated = ref(false);
const recalculating = ref(false);
let calculationRevision = 0;
let calculationStarted = false;
let calculationTimer: ReturnType<typeof setTimeout> | undefined;
const markup = ref<number | null>(null);
const noRounding = ref(false);
const resultLines = computed(
  () => new Map(result.value?.lines.map((line) => [line.lineKey, line]) ?? []),
);
const mutationError = ref("");

watch(
  selectedProduct,
  (value) => {
    selectedId.value = value && typeof value === "object" ? value.id : "";
  },
  { flush: "sync" },
);

const recipeQuery = useQuery({
  queryKey: computed(() => [
    "product-cost-calculator-recipe",
    props.workspace.company.id,
    props.workspace.venue.id,
    selectedId.value,
  ]),
  enabled: computed(() => Boolean(selectedId.value)),
  retry: false,
  queryFn: async (): Promise<CostCalculatorRecipeResponseDto> =>
    requestApi(
      Promise.resolve(
        await productsControllerGetCostCalculatorRecipe(
          props.workspace.company.id,
          props.workspace.venue.id,
          selectedId.value,
          { credentials: "include" },
          identity.apiFetch,
        ),
      ),
    ),
});
const recipe = computed(() => recipeQuery.data.value);
const priceUnits = computed(() => recipe.value?.priceUnits ?? []);
const loadError = computed(() => recipeQuery.isError.value);
const calculateMutation = useMutation({
  mutationFn: async (request: {
    companyId: string;
    venueId: string;
    productId: string;
    input: CostCalculationRequestDto;
  }): Promise<CostCalculationResponseDto> => {
    await identity.refreshCsrf();
    return requestApi(
      Promise.resolve(
        await productsControllerCalculateCost(
          request.companyId,
          request.venueId,
          request.productId,
          request.input,
          { credentials: "include", headers: { "x-csrf-token": identity.csrfToken.value } },
          identity.apiFetch,
        ),
      ),
    );
  },
});

const quickGarnishRows = computed(() => recipe.value?.product.garnishes ?? []);
const componentRows = computed<ComponentRow[]>(() => {
  if (!recipe.value) return [];
  const rows: ComponentRow[] = [];
  const walk = (node: CostCalculatorProductResponseDto, scale: number, path: string[]) => {
    for (const component of node.components) {
      const nextPath = [...path, component.id];
      const key = nextPath.join(".");
      if (component.product.type === "INGREDIENT") {
        rows.push({
          key,
          name: component.product.name,
          amount: component.amount * scale,
          unit: component.unit,
          kind: "INGREDIENT",
        });
      } else if (!component.product.output) {
        rows.push({
          key,
          name: component.product.name,
          amount: component.amount * scale,
          unit: component.unit,
          issue: "Не указан фактический выход",
          kind: "ISSUE",
        });
      } else {
        const factor = automaticFactor(component.unit, component.product.output.unit);
        if (factor === null)
          rows.push({
            key,
            name: component.product.name,
            amount: component.amount * scale,
            unit: component.unit,
            issue: `Нужен пересчёт в ${component.product.output.unit.label}`,
            kind: "ISSUE",
          });
        else
          walk(
            component.product,
            (scale * component.amount * factor) / component.product.output.amount,
            nextPath,
          );
      }
    }
  };
  walk(recipe.value.product, 1, []);
  return rows;
});
const tableRows = computed<CalculatorTableRow[]>(() => [
  ...componentRows.value,
  ...quickGarnishRows.value.map((garnish) => ({
    key: `garnish-${garnish.id}`,
    id: garnish.id,
    name: garnish.name,
    kind: "QUICK_GARNISH" as const,
  })),
]);
watch(
  () => [props.workspace.company.id, props.workspace.venue.id],
  () => clearProduct(),
);
watch(selectedId, () => {
  calculationStarted = false;
  cancelCalculation();
  hasCalculated.value = false;
  markup.value = null;
  noRounding.value = false;
  result.value = null;
  calculationAttempted.value = false;
  mutationError.value = "";
  ingredientInputs.value = {};
  quickInputs.value = {};
});
watch(recipe, (value) => {
  if (value) initializeInputs(value);
});

function initializeInputs(value: CostCalculatorRecipeResponseDto): void {
  const ingredients: Record<string, TemporaryIngredient> = {};
  const visit = (node: CostCalculatorProductResponseDto, path: string[]) => {
    for (const component of node.components) {
      const next = [...path, component.id];
      if (component.product.type === "INGREDIENT") {
        ingredients[next.join(".")] = {
          mode: compatiblePriceUnit(component.unit) ? "UNIT_PRICE" : undefined,
          priceUnitId: compatiblePriceUnit(component.unit)?.id,
        };
      } else visit(component.product, next);
    }
  };
  visit(value.product, []);
  ingredientInputs.value = ingredients;
  quickInputs.value = Object.fromEntries(
    value.product.garnishes.map((item) => {
      const priceUnit = requiresGarnishEstimate(item.id)
        ? undefined
        : compatiblePriceUnit(item.unit);
      return [
        item.id,
        priceUnit
          ? {
              mode: "UNIT_PRICE",
              amount: item.amount,
              unitId: item.unit.id,
              priceUnitId: priceUnit.id,
            }
          : {},
      ];
    }),
  );
}

function resetCalculation(): void {
  calculationStarted = false;
  cancelCalculation();
  hasCalculated.value = false;
  result.value = null;
  markup.value = null;
  noRounding.value = false;
  calculationAttempted.value = false;
  mutationError.value = "";
  ingredientInputs.value = {};
  quickInputs.value = {};
  if (recipe.value) initializeInputs(recipe.value);
}

function cancelCalculation(): void {
  recalculating.value = false;
  calculationRevision++;
  if (calculationTimer !== undefined) clearTimeout(calculationTimer);
  calculationTimer = undefined;
}

watch(
  [ingredientInputs, quickInputs],
  () => {
    cancelCalculation();
    if (!hasCalculated.value && !calculationStarted) return;
    recalculating.value = true;
    result.value = null;
    calculationTimer = setTimeout(() => {
      calculationTimer = undefined;
      calculate();
    }, 400);
  },
  { deep: true, flush: "sync" },
);

onBeforeUnmount(cancelCalculation);

function marginPercent(cost: number, percent: number): string {
  const price = cost * (1 + percent / 100);
  if (price === 0) return "—";
  return (
    new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 }).format(
      ((price - cost) / price) * 100,
    ) + " %"
  );
}

function updateMarkupInput(event: { value: string | number | undefined }): void {
  const value = typeof event.value === "number" ? event.value : null;
  markup.value =
    value !== null && Number.isFinite(value) && value >= 0 && value <= 10000 ? value : null;
}

function displayPrice(cost: number, percent = 0): string {
  const cents = Math.round(cost * 100);
  const hundredthsOfPercent = Math.round(percent * 100);
  const priceInMillionths = cents * (10000 + hundredthsOfPercent);
  return noRounding.value
    ? money(priceInMillionths / 1000000)
    : new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(
        Math.ceil(priceInMillionths / 1000000),
      );
}

function updateProductSearch(value: SearchItem | string | null): void {
  if (typeof value !== "string") return;
  searchText.value = value;
  selectedId.value = "";
  result.value = null;
}
function clearProduct(): void {
  searchText.value = "";
  selectedProduct.value = null;
  selectedId.value = "";
  result.value = null;
}
function selectProduct(event: { value: SearchItem }): void {
  selectedProduct.value = event.value;
  selectedId.value = event.value.id;
}
function openCalculationMenu(event: MouseEvent, row: CalculatorTableRow): void {
  if (row.kind === "QUICK_GARNISH")
    activeCalculationMenu.value = { kind: "QUICK_GARNISH", id: row.id };
  else if (row.kind === "INGREDIENT")
    activeCalculationMenu.value = { kind: "INGREDIENT", id: row.key };
  quickGarnishMenu.value?.toggle(event);
}
function setQuickGarnishMode(mode: NonNullable<TemporaryQuickGarnish["mode"]>): void {
  const garnishId = activeCalculationMenu.value?.id ?? "";
  const input = quickInputs.value[garnishId];
  if (!input) return;
  if (mode === "UNIT_PRICE") {
    const garnish = recipe.value?.product.garnishes.find((item) => item.id === garnishId);
    Object.assign(input, {
      mode,
      amount: garnish?.amount,
      unitId: garnish?.unit.id,
      priceUnitId: garnish ? compatiblePriceUnit(garnish.unit)?.id : undefined,
      unitPrice: undefined,
    });
  } else if (mode === "ESTIMATE") {
    Object.assign(input, {
      mode,
      amount: undefined,
      unitPrice: undefined,
      priceUnitId: undefined,
    });
  } else {
    Object.assign(input, { mode, amount: undefined, unitPrice: undefined, priceUnitId: undefined });
  }
  quickGarnishMenu.value?.hide();
}
function setIngredientMode(mode: "ESTIMATE" | "OMIT"): void {
  const lineKey = activeCalculationMenu.value?.id ?? "";
  const input = ingredientInputs.value[lineKey];
  if (!input) return;
  Object.assign(input, {
    mode,
    priceUnitId: undefined,
    unitPrice: undefined,
    estimatedCost: undefined,
  });
  calculationAttempted.value = false;
  quickGarnishMenu.value?.hide();
}
function ingredientMode(row: CalculatorTableRow): TemporaryIngredient["mode"] {
  return row.kind === "INGREDIENT" ? ingredientInputs.value[row.key]?.mode : undefined;
}
function unsupportedIngredient(row: CalculatorTableRow): boolean {
  return (
    row.kind === "INGREDIENT" &&
    !priceUnits.value.some((unit) => automaticFactor(row.unit, unit) !== null)
  );
}
function ingredientEstimateInvalid(row: CalculatorTableRow): boolean {
  return row.kind === "INGREDIENT" && ingredientInputs.value[row.key]?.estimatedCost === undefined;
}
function showResultValue(row: CalculatorTableRow): boolean {
  if (row.kind === "INGREDIENT") {
    const input = ingredientInputs.value[row.key];
    return (
      input?.mode === "UNIT_PRICE" && input.unitPrice !== undefined && Boolean(input.priceUnitId)
    );
  }
  if (row.kind === "QUICK_GARNISH") {
    const input = quickInputs.value[row.id];
    return (
      input?.mode === "UNIT_PRICE" && input.unitPrice !== undefined && Boolean(input.priceUnitId)
    );
  }
  return false;
}
function quickUnitPriceEnabled(row: CalculatorTableRow): boolean {
  return row.kind === "QUICK_GARNISH" && quickInputs.value[row.id]!.mode === "UNIT_PRICE";
}
function quickEstimateEnabled(row: CalculatorTableRow): boolean {
  return row.kind === "QUICK_GARNISH" && quickInputs.value[row.id]!.mode === "ESTIMATE";
}
function quickInputPrice(row: CalculatorTableRow): number | undefined {
  return row.kind === "QUICK_GARNISH" ? quickInputs.value[row.id]?.unitPrice : undefined;
}
function quickPriceUnitId(row: CalculatorTableRow): string | undefined {
  return row.kind === "QUICK_GARNISH" ? quickInputs.value[row.id]?.priceUnitId : undefined;
}
function updateIngredientPrice(
  key: string,
  field: "unitPrice" | "estimatedCost",
  value: string | number | undefined,
): void {
  const input = ingredientInputs.value[key];
  if (input) input[field] = typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function updateQuickInputPrice(row: CalculatorTableRow, value: number | null): void {
  if (row.kind === "QUICK_GARNISH") updateQuickPrice(row.id, value);
}
function hasPriceInput(row: CalculatorTableRow): boolean {
  if (row.kind === "INGREDIENT")
    return ingredientMode(row) === "UNIT_PRICE" || ingredientMode(row) === "ESTIMATE";
  return (
    row.kind === "QUICK_GARNISH" &&
    (quickInputs.value[row.id]!.mode === "UNIT_PRICE" ||
      quickInputs.value[row.id]!.mode === "ESTIMATE")
  );
}
function hasPriceUnitInput(row: CalculatorTableRow): boolean {
  return (
    (row.kind === "INGREDIENT" && ingredientMode(row) === "UNIT_PRICE") ||
    quickUnitPriceEnabled(row)
  );
}
function garnishAmount(row: CalculatorTableRow): string {
  if (row.kind !== "QUICK_GARNISH") return "";
  const garnish = recipe.value?.product.garnishes.find((item) => item.id === row.id);
  return garnish ? `${formatAmount(garnish.amount)} ${garnish.unit.label}` : "";
}
function updateQuickPrice(id: string, value: number | null): void {
  quickInputs.value[id]!.unitPrice = value ?? undefined;
}
function resultLine(key: string) {
  return resultLines.value.get(key);
}
function priceUnitLabel(id?: string): string {
  return priceUnits.value.find((unit) => unit.id === id)?.label ?? "";
}
function compatiblePriceUnit(unit: { id: string; code: string; kind: string | null }) {
  return priceUnits.value.find((priceUnit) => automaticFactor(unit, priceUnit) !== null);
}
function ingredientUnitInvalid(row: CalculatorTableRow): boolean {
  if (row.kind !== "INGREDIENT") return false;
  const selectedUnitId = ingredientInputs.value[row.key]?.priceUnitId;
  const selectedUnit = priceUnits.value.find((unit) => unit.id === selectedUnitId);
  return Boolean(selectedUnit && automaticFactor(row.unit, selectedUnit) === null);
}
function requiresGarnishEstimate(id: string): boolean {
  const unit = recipe.value?.product.garnishes.find((item) => item.id === id)?.unit;
  return !unit || unit.kind === "COUNT" || !compatiblePriceUnit(unit);
}
function quickGarnishUnitInvalid(row: CalculatorTableRow): boolean {
  if (row.kind !== "QUICK_GARNISH" || quickInputs.value[row.id]?.mode !== "UNIT_PRICE")
    return false;
  const input = quickInputs.value[row.id];
  const garnish = recipe.value?.product.garnishes.find((item) => item.id === row.id);
  const priceUnit = priceUnits.value.find((unit) => unit.id === input?.priceUnitId);
  return Boolean(garnish && priceUnit && automaticFactor(garnish.unit, priceUnit) === null);
}
function calculate(): void {
  mutationError.value = "";
  calculationAttempted.value = true;
  result.value = null;
  if (
    componentRows.value.some(
      (row) =>
        row.kind === "INGREDIENT" &&
        ((ingredientMode(row) === "UNIT_PRICE" && ingredientUnitInvalid(row)) ||
          (ingredientMode(row) === "ESTIMATE" && ingredientEstimateInvalid(row)) ||
          (unsupportedIngredient(row) && !ingredientMode(row))),
    ) ||
    quickGarnishRows.value.some((garnish) =>
      quickGarnishUnitInvalid({ ...garnish, key: `garnish-${garnish.id}`, kind: "QUICK_GARNISH" }),
    )
  ) {
    recalculating.value = false;
    return;
  }
  const ingredientInput = Object.entries(
    ingredientInputs.value,
  ).flatMap<CostCalculatorIngredientInputDto>(([lineKey, value]) =>
    value.mode === "OMIT"
      ? [{ lineKey, mode: "OMIT" as const }]
      : value.mode === "ESTIMATE"
        ? value.estimatedCost === undefined
          ? []
          : [{ lineKey, mode: "ESTIMATE" as const, estimatedCost: value.estimatedCost }]
        : value.priceUnitId && value.unitPrice !== undefined
          ? [
              {
                lineKey,
                mode: "UNIT_PRICE" as const,
                priceUnitId: value.priceUnitId,
                unitPrice: value.unitPrice,
              },
            ]
          : [],
  );
  const quickGarnishInput = Object.entries(
    quickInputs.value,
  ).flatMap<CostCalculatorQuickGarnishDto>(([id, value]) => {
    if (!value.mode) return [];
    if (value.mode === "OMIT") return [{ id, mode: "OMIT" as const }];
    if (value.mode === "ESTIMATE")
      return value.unitPrice === undefined
        ? []
        : [{ id, mode: "ESTIMATE" as const, estimatedPrice: value.unitPrice }];
    if (value.unitPrice === undefined || !value.priceUnitId) return [];
    if (value.amount === undefined || !value.unitId) return [];
    return [
      {
        id,
        mode: "UNIT_PRICE" as const,
        amount: value.amount,
        unitId: value.unitId,
        priceUnitId: value.priceUnitId,
        unitPrice: value.unitPrice,
      },
    ];
  });
  calculationStarted = true;
  const revision = ++calculationRevision;
  calculateMutation
    .mutateAsync({
      companyId: props.workspace.company.id,
      venueId: props.workspace.venue.id,
      productId: selectedId.value,
      input: { ingredientInputs: ingredientInput, quickGarnishes: quickGarnishInput },
    })
    .then((value) => {
      if (revision !== calculationRevision) return;
      result.value = value;
      recalculating.value = false;
      hasCalculated.value = true;
    })
    .catch((error: unknown) => {
      if (revision !== calculationRevision) return;
      recalculating.value = false;
      mutationError.value = error instanceof Error ? error.message : "Не удалось выполнить расчёт.";
    });
}
function formatAmount(value: number): string {
  return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 }).format(value);
}
function money(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
function automaticFactor(
  from: { id: string; code: string; kind: string | null },
  to: { id: string; code: string; kind: string | null },
): number | null {
  if (from.id === to.id) return 1;
  if (!from.kind || from.kind !== to.kind) return null;
  const factors: Record<string, number> = { ml: 1, l: 1000, g: 1, kg: 1000, pc: 1 };
  return factors[from.code] && factors[to.code] ? factors[from.code]! / factors[to.code]! : null;
}
</script>

<style scoped>
.cost-calculator-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 110px 90px;
  align-items: center;
  gap: 0.5rem;
}

.cost-calculator-grid-with-sum {
  grid-template-columns: minmax(0, 1fr) 110px 90px 96px;
}

.cost-calculator-header {
  padding-block: 0.25rem;
  white-space: nowrap;
}

.cost-calculator-header > span {
  display: block;
  width: 100%;
  justify-self: start;
  text-align: left;
}

.cost-calculator-row {
  padding-block: 0.25rem;
}

.cost-calculator-mobile-amount,
.cost-calculator-mobile-label {
  display: none;
}

:deep(.p-inputnumber-input) {
  min-width: 0;
  padding-inline: 0.375rem;
}

:deep(.p-select-label) {
  overflow: hidden;
  padding-inline: 0.375rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 640px) {
  .cost-calculator-header {
    display: none;
  }

  .cost-calculator-grid {
    grid-template-columns: 110px 90px 96px;
    gap: 0.375rem;
  }

  .cost-calculator-grid-with-sum {
    grid-template-columns: 110px 90px 96px;
  }

  .cost-calculator-item {
    grid-column: 1 / -1;
  }

  .cost-calculator-mobile-amount {
    display: inline;
  }

  .cost-calculator-desktop-amount {
    display: none;
  }

  .cost-calculator-mobile-label {
    display: block;
  }

  .cost-calculator-sum {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
