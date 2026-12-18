<template>
  <div class="flex w-full min-w-0 flex-col gap-2">
    <IngredientSelector
      ref="selector"
      :model-value="selectedProduct"
      :company-id="companyId"
      :venue-id="venueId"
      :service-session-id="serviceSessionId"
      search-types="INGREDIENT,GARNISH"
      :excluded-ids="excludedProductIds"
      keep-overlay-open-on-scroll
      float-label
      label="Гарнир"
      :input-id="inputId"
      :invalid="invalid"
      @update:model-value="selectProduct"
      @hide="handleSelectorHide"
    >
      <template #footer="{ query, loading, hasResults, hasError, hasLoaded }">
        <div
          v-if="query.trim().length >= 2"
          class="box-border flex w-full min-w-0 max-w-full flex-col items-center gap-2 p-2"
          @mousedown.stop
        >
          <span v-if="loading" class="text-xs text-color-secondary">Ищем гарнир…</span>
          <template v-else-if="hasLoaded && !hasError">
            <span v-if="!hasResults" class="text-xs text-color-secondary">Гарнир не найден</span>
            <template v-if="canCreate">
              <Divider class="!my-0" />
              <span v-if="hasResults" class="text-xs text-color-secondary">Не нашли нужное?</span>
              <div
                v-if="creating"
                class="flex w-full min-w-0 flex-col gap-2"
                @pointerdown.capture="draftActive = true"
                @input.capture="draftActive = true"
                @change.capture="draftActive = true"
                @submit.stop
              >
                <LocalIngredientCreateForm
                  compact
                  group-label="Создание гарнира"
                  name-label="Название гарнира"
                  submit-label="Добавить"
                  :initial-name="initialName"
                  :categories="categories"
                  :create="create"
                  @cancel="closeCreation"
                  @created="ingredientCreated"
                />
              </div>
              <Button
                v-else
                type="button"
                label="Создать гарнир"
                icon="pi pi-plus"
                severity="secondary"
                variant="text"
                size="small"
                @mousedown.prevent
                @click.stop="startCreating(query)"
              />
            </template>
          </template>
        </div>
      </template>
    </IngredientSelector>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import IngredientSelector from "~/features/products/components/IngredientSelector.vue";
import LocalIngredientCreateForm from "~/features/products/components/LocalIngredientCreateForm.vue";
import type { ProductCreated, ProductSearchItem } from "~/features/products/types";

type GarnishOption = { id: string; name: string };
const props = defineProps<{
  companyId: string;
  venueId: string;
  serviceSessionId?: string;
  inputId: string;
  options: GarnishOption[];
  canCreate: boolean;
  categories: Array<{ code: string; name: string }>;
  create: (input: {
    name: string;
    categoryCode: string;
    brand?: string;
  }) => Promise<ProductCreated>;
  invalid?: boolean;
  excludedKeys?: string[];
}>();
const model = defineModel<string>({ default: "" });
const selector = ref<InstanceType<typeof IngredientSelector> | null>(null);
const creating = ref(false);
const draftActive = ref(false);
const initialName = ref("");
const selected = ref<ProductSearchItem | null>(null);
const excludedProductIds = computed(() => props.excludedKeys ?? []);
const selectedProduct = computed<ProductSearchItem | null>(() => {
  if (selected.value && model.value === selected.value.id) return selected.value;
  const option = props.options.find((item) => item.id === model.value);
  if (!option) return null;
  return {
    id: option.id,
    name: option.name,
    type: "GARNISH",
    venueId: props.venueId,
    scope: "VENUE",
    matchReason: "EXACT_NAME",
    workflowStatus: null,
    brand: null,
    categoryCode: null,
    strength: null,
  };
});

function selectProduct(product: ProductSearchItem | null): void {
  if (!product || typeof product !== "object") return;
  if (props.excludedKeys?.includes(product.id)) return;
  selected.value = product;
  model.value = product.id;
  closeCreation();
}

function startCreating(query: string): void {
  initialName.value = query;
  creating.value = true;
}

function closeCreation(): void {
  creating.value = false;
  draftActive.value = false;
  initialName.value = "";
}

function handleSelectorHide(): void {
  if (!draftActive.value) closeCreation();
}

async function ingredientCreated(product: ProductCreated): Promise<void> {
  selectProduct({
    id: product.id,
    name: product.name,
    type: "INGREDIENT",
    venueId: product.venueId,
    scope: "VENUE",
    matchReason: "EXACT_NAME",
    workflowStatus: null,
    brand: null,
    categoryCode: null,
    strength: null,
  });
  closeCreation();
  await nextTick();
  selector.value?.hideSuggestions();
}
</script>
