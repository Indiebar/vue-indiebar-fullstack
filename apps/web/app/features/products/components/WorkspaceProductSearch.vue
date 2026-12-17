<template>
  <section v-if="mode === 'home'" class="relative z-30 w-full min-w-0">
    <HomeProductSearch
      v-model:search-text="searchText"
      :items="visibleItems"
      :loading="showLoading"
      :error="productQuery.isError.value"
      :ready="isQueryCurrent"
      @select="selectResult"
    />
  </section>

  <template v-else>
    <Button
      label="Поиск"
      icon="pi pi-search"
      severity="secondary"
      variant="outlined"
      size="small"
      @click="drawerVisible = true"
    />
    <AppDrawer
      v-model:visible="drawerVisible"
      dismissable
      header="Поиск"
      position="right"
      class="drawer-size-lg"
      :pt="{
        root: { class: 'h-full' },
        content: { class: 'h-full' },
        pcCloseButton: { root: { class: '!rounded-md' } },
      }"
    >
      <SearchFields v-model:search-text="searchText" />
      <SearchResults
        :items="visibleItems"
        :loading="showLoading"
        :active="searchText.trim().length >= 2"
        :error="productQuery.isError.value"
        :ready="isQueryCurrent"
        @select="selectResult"
      />
    </AppDrawer>
  </template>

  <CocktailCardDrawer
    v-if="previewItem?.type === 'COCKTAIL' && previewItem.venueId === workspace.venue.id"
    :visible="true"
    :cocktail-id="previewItem.id"
    :workspace="workspace"
    @update:visible="closePreview"
    @edit-product="editCocktail"
  />
  <PreparationCardDrawer
    v-if="previewItem?.type === 'PREPARATION' && previewItem.venueId === workspace.venue.id"
    :visible="true"
    :preparation-id="previewItem.id"
    :workspace="workspace"
    @update:visible="closePreview"
    @edit-product="editPreparation"
  />
  <GarnishCardDrawer
    v-if="previewItem?.type === 'GARNISH' && previewItem.venueId === workspace.venue.id"
    :visible="true"
    :garnish-id="previewItem.id"
    :workspace="workspace"
    @update:visible="closePreview"
    @edit-product="editGarnish"
  />

  <CocktailFormDrawer
    v-if="editingProduct?.type === 'COCKTAIL'"
    :visible="true"
    :company-id="workspace.company.id"
    :venue-id="workspace.venue.id"
    :can-manage="canManageProducts"
    mode="edit"
    :cocktail="editingProduct.product"
    @update:visible="closeEditDrawer"
    @updated="refreshSearchResults"
  />
  <PreparationFormDrawer
    v-if="editingProduct?.type === 'PREPARATION'"
    :visible="true"
    :company-id="workspace.company.id"
    :venue-id="workspace.venue.id"
    :can-manage="canManageProducts"
    mode="edit"
    :preparation="editingProduct.product"
    @update:visible="closeEditDrawer"
    @updated="refreshSearchResults"
  />
  <GarnishFormDrawer
    v-if="editingProduct?.type === 'GARNISH'"
    :visible="true"
    :company-id="workspace.company.id"
    :venue-id="workspace.venue.id"
    :can-manage="canManageProducts"
    mode="edit"
    :garnish="editingProduct.product"
    @update:visible="closeEditDrawer"
    @updated="refreshSearchResults"
  />
</template>

<script setup lang="ts">
import { defineAsyncComponent, computed, ref, watch } from "vue";
import type { Workspace } from "~/types/user-workspaces";
import {
  useWorkspaceProductSearch,
  type WorkspaceSearchItem,
} from "../composables/useWorkspaceProductSearch";

import type { CocktailCardResponseDto } from "~/features/cocktails/composables/useCocktails";
import type { PreparationCardResponseDto } from "~/features/preparations/composables/usePreparations";
import type { GarnishCardResponseDto } from "~/features/garnishes/composables/useGarnishes";
import SearchFields from "./WorkspaceProductSearchFields.vue";
import HomeProductSearch from "./HomeProductSearch.vue";
import SearchResults from "./WorkspaceProductSearchResults.vue";
import { venueRoute } from "~/utils/workspace-route";

const props = withDefaults(defineProps<{ workspace: Workspace; mode?: "home" | "trigger" }>(), {
  mode: "trigger",
});
const { debouncedSearch, productQuery, searchText } = useWorkspaceProductSearch(
  () => props.workspace,
);
const drawerVisible = ref(false);
const previewItem = ref<WorkspaceSearchItem | null>(null);
const editingProduct = ref<
  | { type: "COCKTAIL"; product: CocktailCardResponseDto }
  | { type: "PREPARATION"; product: PreparationCardResponseDto }
  | { type: "GARNISH"; product: GarnishCardResponseDto }
  | null
>(null);
watch(
  () => [props.workspace.company.id, props.workspace.venue.id],
  () => {
    previewItem.value = null;
    editingProduct.value = null;
  },
);
const canManageProducts = computed(() => props.workspace.permissions.includes("manage_products"));
const isQueryCurrent = computed(() => searchText.value.trim() === debouncedSearch.value);
const page = computed(() => (isQueryCurrent.value ? productQuery.data.value : undefined));
const visibleItems = computed(() => page.value?.items ?? []);
const showLoading = computed(
  () =>
    searchText.value.trim().length >= 2 && (!isQueryCurrent.value || productQuery.isFetching.value),
);
function selectResult(item: WorkspaceSearchItem): void {
  if (
    item.scope === "VENUE" &&
    item.venueId === props.workspace.venue.id &&
    (item.type === "COCKTAIL" || item.type === "PREPARATION" || item.type === "GARNISH")
  ) {
    previewResult(item);
    return;
  }

  if (item.type === "INGREDIENT" || !item.venueId) return;
  if (item.venueId === props.workspace.venue.id) {
    const pathByType: Record<string, string> = {
      COCKTAIL: "cocktails",
      PREPARATION: "preparations",
      GARNISH: "garnishes",
    };
    const section = pathByType[item.type];
    if (!section) return;
    void navigateTo(venueRoute(props.workspace, `${section}/${item.id}`));
    drawerVisible.value = false;
    return;
  }
}

function previewResult(item: WorkspaceSearchItem): void {
  if (
    item.scope !== "VENUE" ||
    (item.type !== "COCKTAIL" && item.type !== "PREPARATION" && item.type !== "GARNISH")
  )
    return;

  if (item.venueId === props.workspace.venue.id) {
    previewItem.value = item;
  }
}

function closePreview(): void {
  previewItem.value = null;
}

function editCocktail(product: CocktailCardResponseDto): void {
  if (!canManageProducts.value) return;
  previewItem.value = null;
  editingProduct.value = { type: "COCKTAIL", product };
}

function editPreparation(product: PreparationCardResponseDto): void {
  if (!canManageProducts.value) return;
  previewItem.value = null;
  editingProduct.value = { type: "PREPARATION", product };
}

function editGarnish(product: GarnishCardResponseDto): void {
  if (!canManageProducts.value) return;
  previewItem.value = null;
  editingProduct.value = { type: "GARNISH", product };
}

function closeEditDrawer(visible: boolean): void {
  if (!visible) editingProduct.value = null;
}

function refreshSearchResults(): void {
  void productQuery.refetch();
}
const CocktailCardDrawer = defineAsyncComponent(
  () => import("~/features/cocktails/components/CocktailCardDrawer.vue"),
);
const CocktailFormDrawer = defineAsyncComponent(
  () => import("~/features/cocktails/components/CocktailFormDrawer.vue"),
);
const PreparationCardDrawer = defineAsyncComponent(
  () => import("~/features/preparations/components/PreparationCardDrawer.vue"),
);
const PreparationFormDrawer = defineAsyncComponent(
  () => import("~/features/preparations/components/PreparationFormDrawer.vue"),
);
const GarnishCardDrawer = defineAsyncComponent(
  () => import("~/features/garnishes/components/GarnishCardDrawer.vue"),
);
const GarnishFormDrawer = defineAsyncComponent(
  () => import("~/features/garnishes/components/GarnishFormDrawer.vue"),
);
</script>
