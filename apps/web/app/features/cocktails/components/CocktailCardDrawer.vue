<template>
  <AppDrawer
    :visible="visible"
    dismissable
    position="right"
    class="drawer-size-md product-view-drawer"
    :class="{ 'drawer-size-lg': showProcess }"
    :pt="{
      header: { class: '!items-start sm:!items-center' },
      title: { style: { fontSize: '1.25rem', fontWeight: '600' } },
      root: { class: 'h-full' },
      content: { class: 'flex min-h-0 flex-1 flex-col overflow-hidden' },
      pcCloseButton: { root: { class: '!rounded-md' } },
    }"
    @update:visible="emit('update:visible', $event)"
  >
    <template #header="{ class: titleClass }">
      <div class="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center">
        <span
          :class="[
            titleClass,
            'w-full min-w-0 flex-1 truncate whitespace-nowrap leading-none sm:w-auto',
          ]"
          >{{ cocktail?.name ?? "Карточка коктейля" }}</span
        >
        <div class="flex max-w-full flex-wrap items-center gap-2 sm:contents">
          <AppTag
            v-for="category in cocktail?.categories ?? []"
            :key="category.id"
            :value="category.label"
            severity="secondary"
          />
          <AppTag
            v-if="cocktail"
            :value="cocktail.workflowStatus === 'IN_DEVELOPMENT' ? 'Проработка' : 'Активен'"
            :severity="cocktail.workflowStatus === 'IN_DEVELOPMENT' ? 'warn' : 'success'"
          />
        </div>
      </div>
    </template>

    <AppMessage v-if="cocktailQuery.isError.value" severity="error" :closable="false">
      Коктейль не найден или недоступен в этом заведении.
    </AppMessage>
    <LoadingIndicator v-else-if="cocktailQuery.isLoading.value" />
    <article v-else-if="cocktail" class="flex min-h-0 flex-1 flex-col gap-3">
      <ProcessCardWarning
        v-if="!showProcess"
        :company-id="companyId"
        :venue-id="venueId"
        :product-id="cocktail.id"
        :can-manage="canManage"
      />
      <SelectButton
        :model-value="showProcess ? 'process' : 'card'"
        :options="cardViewOptions"
        option-label="label"
        option-value="value"
        size="small"
        :allow-empty="false"
        aria-label="Вид карточки"
        class="self-start"
        @update:model-value="showProcess = $event === 'process'"
      />
      <ProcessCardViewer
        v-if="showProcess"
        :company-id="companyId"
        :venue-id="venueId"
        :product-id="cocktail.id"
        :can-manage="canManage"
        :can-export="canExport"
        :technology="cocktail.technology"
        :garnishes="
          cocktail.garnishes.map((item) => ({
            name: item.name,
            quantity: item.amount + ' ' + item.unit,
          }))
        "
        :flow-ingredients="[
          ...cocktail.components.map((item) => ({
            id: item.productId,
            name: item.name,
            amount: String(item.amount),
            unit: item.unit ?? '',
          })),
          ...cocktail.garnishes.map((item) => ({
            id: item.id,
            name: item.name,
            amount: String(item.amount),
            unit: item.unit ?? '',
          })),
        ]"
        :ingredients="
          cocktail.components.map((item) => ({
            name: item.name,
            quantity: item.amount + ' ' + item.unit,
          }))
        "
        @edit="requestProcessEdit"
        @back="showProcess = false"
      />
      <div v-if="!showProcess" class="min-h-0 flex-1 overflow-y-auto">
        <Card class="!border-0 !bg-transparent !shadow-none" :pt="cocktailCardPt">
          <template #content>
            <div class="flex flex-col gap-3">
              <section>
                <h2
                  class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold"
                  :style="sectionHeadingStyle"
                >
                  <span
                    aria-hidden="true"
                    class="h-4 w-1 shrink-0 rounded-full"
                    :style="sectionMarkerStyle"
                  />
                  Состав:
                </h2>
                <ul class="mt-1 divide-y divide-[var(--p-content-border-color)]">
                  <li
                    v-for="component in cocktail.components"
                    :key="component.id"
                    class="flex justify-between gap-4 py-1.5 text-sm"
                  >
                    <span>{{ component.name }}</span>
                    <span class="whitespace-nowrap text-color-secondary"
                      >{{ component.amount }} {{ component.unit }}</span
                    >
                  </li>
                </ul>
                <div
                  v-if="cocktail.output"
                  class="flex items-center justify-between gap-4 border-t border-[var(--p-content-border-color)] pt-1.5 text-sm"
                >
                  <span class="text-color-secondary">Фактический выход:</span>
                  <span class="whitespace-nowrap">
                    {{ cocktail.output.amount }} {{ cocktail.output.unit }}
                  </span>
                </div>
              </section>

              <section v-if="cocktail.garnishes.length">
                <h2
                  class="mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold"
                  :style="sectionHeadingStyle"
                >
                  <span
                    aria-hidden="true"
                    class="h-4 w-1 shrink-0 rounded-full"
                    :style="sectionMarkerStyle"
                  />
                  Гарнир:
                </h2>
                <p class="text-sm text-color-secondary">
                  {{
                    cocktail.garnishes
                      .map((item) => `${item.name} — ${item.amount} ${item.unit ?? ""}`)
                      .join(", ")
                  }}
                </p>
              </section>

              <section v-if="cocktail.glass || cocktail.ice || cocktail.preparationMethod">
                <h2
                  class="mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold"
                  :style="sectionHeadingStyle"
                >
                  <span
                    aria-hidden="true"
                    class="h-4 w-1 shrink-0 rounded-full"
                    :style="sectionMarkerStyle"
                  />
                  Подача и приготовление:
                </h2>
                <ul class="divide-y divide-[var(--p-content-border-color)]">
                  <li v-if="cocktail.glass" class="flex justify-between gap-4 py-1.5 text-sm">
                    <span class="shrink-0 font-medium">Посуда:</span>
                    <span class="min-w-0 text-right">{{ cocktail.glass }}</span>
                  </li>
                  <li v-if="cocktail.ice" class="flex justify-between gap-4 py-1.5 text-sm">
                    <span class="shrink-0 font-medium">Лёд:</span>
                    <span class="min-w-0 text-right">{{ cocktail.ice }}</span>
                  </li>
                  <li
                    v-if="cocktail.preparationMethod"
                    class="flex justify-between gap-4 py-1.5 text-sm"
                  >
                    <span class="shrink-0 font-medium">Метод:</span>
                    <span class="min-w-0 text-right">{{ cocktail.preparationMethod }}</span>
                  </li>
                </ul>
              </section>

              <section>
                <h2
                  class="mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold"
                  :style="sectionHeadingStyle"
                >
                  <span
                    aria-hidden="true"
                    class="h-4 w-1 shrink-0 rounded-full"
                    :style="sectionMarkerStyle"
                  />
                  Технология приготовления:
                </h2>
                <p class="whitespace-pre-line text-sm leading-5">{{ cocktail.technology }}</p>
              </section>

              <section v-if="cocktail.comment">
                <h2
                  class="mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold"
                  :style="sectionHeadingStyle"
                >
                  <span
                    aria-hidden="true"
                    class="h-4 w-1 shrink-0 rounded-full"
                    :style="sectionMarkerStyle"
                  />
                  Комментарий:
                </h2>
                <p class="whitespace-pre-line text-sm text-color-secondary">
                  {{ cocktail.comment }}
                </p>
              </section>
            </div>
          </template>
        </Card>
      </div>
    </article>
    <template v-if="cocktail" #footer>
      <div v-if="showProcess" :id="'process-card-footer-' + cocktail.id"></div>
      <ProductCardActions
        v-if="!showProcess"
        drawer-footer
        :company-id="companyId"
        :venue-id="venueId"
        :product-id="cocktail.id"
        :product-name="cocktail.name"
        product-type="COCKTAIL"
        :can-manage="canManage"
        :can-archive="canArchive"
        :can-delete-permanently="canDeletePermanently"
        :can-export="canExport"
        :can-view-history="canViewHistory"
        @edit="requestEdit"
        @archived="emit('archived', cocktail.id)"
        @deleted="emit('deleted', $event)"
      />
    </template>
  </AppDrawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import ProcessCardWarning from "~/features/product-process/components/ProcessCardWarning.vue";
import ProcessCardViewer from "~/features/product-process/components/ProcessCardViewer.vue";
import type { Workspace } from "~/types/user-workspaces";
import { useCocktails, type CocktailCardResponseDto } from "../composables/useCocktails";
import ProductCardActions from "~/features/products/components/ProductCardActions.vue";

const props = defineProps<{
  visible: boolean;
  cocktailId: string;
  workspace: Workspace;
  readOnly?: boolean;
}>();
const emit = defineEmits<{
  "update:visible": [visible: boolean];
  "edit-process": [id: string];
  edit: [cocktailId: string];
  "edit-product": [cocktail: CocktailCardResponseDto];
  archived: [cocktailId: string];
  deleted: [cocktailId: string];
}>();
const cardViewOptions = [
  { label: "Стационная карта", value: "card" },
  { label: "Технологическая карта", value: "process" },
];
const showProcess = ref(false);
watch(
  () => [props.visible, props.cocktailId],
  () => {
    showProcess.value = false;
  },
);
const companyId = computed(() => props.workspace.company.id);
const venueId = computed(() => props.workspace.venue.id);
const { cocktailQuery: createCocktailQuery } = useCocktails(companyId, venueId);
const cocktailQuery = createCocktailQuery(() => props.cocktailId);
const cocktail = computed(() => cocktailQuery.data.value ?? null);
const canExport = computed(() => props.workspace.permissions.includes("export_data"));
const canViewHistory = computed(
  () => !props.readOnly && props.workspace.permissions.includes("view_history"),
);
const canManage = computed(
  () => !props.readOnly && props.workspace.permissions.includes("manage_products"),
);
const canArchive = computed(
  () => !props.readOnly && props.workspace.permissions.includes("manage_product_archive"),
);
const canDeletePermanently = computed(
  () => !props.readOnly && props.workspace.permissions.includes("delete_products_permanently"),
);
const cocktailCardPt = {
  body: { class: "!p-0" },
  content: { class: "!p-0" },
};
const sectionHeadingStyle = { backgroundColor: "var(--p-surface-50)" };

function requestProcessEdit(): void {
  if (cocktail.value) emit("edit-process", cocktail.value.id);
}
function requestEdit(): void {
  if (!cocktail.value) return;
  emit("edit-product", cocktail.value);
  emit("edit", cocktail.value.id);
}
const sectionMarkerStyle = { backgroundColor: "var(--p-primary-color)" };
</script>
