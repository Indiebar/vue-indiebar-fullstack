<template>
  <AppDrawer
    :visible="visible"
    dismissable
    position="right"
    class="drawer-size-md product-view-drawer"
    :class="{ 'drawer-size-lg': showProcess }"
    :pt="drawerPt"
    @update:visible="emit('update:visible', $event)"
  >
    <template #header="{ class: titleClass }">
      <div class="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center">
        <span
          :class="[
            titleClass,
            'w-full min-w-0 flex-1 truncate whitespace-nowrap leading-none sm:w-auto',
          ]"
          >{{ preparation?.name ?? "Карточка полуфабриката" }}</span
        >
        <div class="flex max-w-full flex-wrap items-center gap-2 sm:contents">
          <AppTag v-if="preparation" :value="preparation.categoryName" severity="secondary" />
          <AppTag
            v-if="preparation"
            :value="preparation.workflowStatus === 'IN_DEVELOPMENT' ? 'Проработка' : 'Активен'"
            :severity="preparation.workflowStatus === 'IN_DEVELOPMENT' ? 'warn' : 'success'"
          />
        </div>
      </div>
    </template>
    <AppMessage v-if="preparationQuery.isError.value" severity="error" :closable="false"
      >Полуфабрикат не найден или недоступен в этом заведении.</AppMessage
    >
    <LoadingIndicator v-else-if="preparationQuery.isLoading.value" />
    <article v-else-if="preparation" class="flex min-h-0 flex-1 flex-col gap-3">
      <ProcessCardWarning
        v-if="!showProcess"
        :company-id="companyId"
        :venue-id="venueId"
        :product-id="preparation.id"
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
        :product-id="preparation.id"
        :can-manage="canManage"
        :can-export="canExport"
        :technology="preparation.technology"
        :flow-ingredients="
          preparation.components.map((item) => ({
            id: item.productId,
            name: item.name,
            amount: String(item.amount),
            unit: item.unit,
          }))
        "
        :ingredients="
          preparation.components.map((item) => ({
            name: item.name,
            quantity: item.amount + ' ' + item.unit,
          }))
        "
        @edit="requestProcessEdit"
        @back="showProcess = false"
      />
      <div v-if="!showProcess" class="min-h-0 flex-1 overflow-y-auto">
        <Card class="!border-0 !bg-transparent !shadow-none" :pt="cardPt">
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
                  />Состав:
                </h2>
                <ul class="mt-1 divide-y divide-[var(--p-content-border-color)]">
                  <li
                    v-for="component in preparation.components"
                    :key="component.id"
                    class="flex justify-between gap-4 py-1.5 text-sm"
                  >
                    <NuxtLink
                      v-if="!readOnly && component.productType === 'PREPARATION'"
                      :to="preparationPath(component.productId)"
                      class="text-primary hover:underline"
                      >{{ component.name }}</NuxtLink
                    >
                    <span v-else>{{ component.name }}</span
                    ><span class="whitespace-nowrap text-color-secondary"
                      >{{ component.amount }} {{ component.unit }}</span
                    >
                  </li>
                </ul>
                <div
                  v-if="preparation.output"
                  class="flex items-center justify-between gap-4 border-t border-[var(--p-content-border-color)] pt-1.5 text-sm"
                >
                  <span class="text-color-secondary">Фактический выход:</span
                  ><span class="whitespace-nowrap"
                    >{{ preparation.output.amount }} {{ preparation.output.unit }}</span
                  >
                </div>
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
                  />Технология приготовления:
                </h2>
                <p class="whitespace-pre-line text-sm leading-5">{{ preparation.technology }}</p>
              </section>
              <section v-if="preparation.comment">
                <h2
                  class="mb-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm font-semibold"
                  :style="sectionHeadingStyle"
                >
                  <span
                    aria-hidden="true"
                    class="h-4 w-1 shrink-0 rounded-full"
                    :style="sectionMarkerStyle"
                  />Комментарий:
                </h2>
                <p class="whitespace-pre-line text-sm text-color-secondary">
                  {{ preparation.comment }}
                </p>
              </section>
            </div>
          </template>
        </Card>
      </div>
    </article>
    <template v-if="preparation" #footer>
      <div v-if="showProcess" :id="'process-card-footer-' + preparation.id"></div>
      <ProductCardActions
        v-if="!showProcess"
        drawer-footer
        :company-id="companyId"
        :venue-id="venueId"
        :product-id="preparation.id"
        :product-name="preparation.name"
        product-type="PREPARATION"
        :can-manage="canManage"
        :can-archive="canArchive"
        :can-delete-permanently="canDeletePermanently"
        :can-export="canExport"
        :can-view-history="canViewHistory"
        @edit="requestEdit"
        @archived="emit('archived', preparation.id)"
        @deleted="emit('deleted', $event)"
      />
    </template>
  </AppDrawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import ProcessCardWarning from "~/features/product-process/components/ProcessCardWarning.vue";
import ProcessCardViewer from "~/features/product-process/components/ProcessCardViewer.vue";
import ProductCardActions from "~/features/products/components/ProductCardActions.vue";
import type { Workspace } from "~/types/user-workspaces";
import { usePreparations, type PreparationCardResponseDto } from "../composables/usePreparations";
import { venueRoute } from "~/utils/workspace-route";

const props = defineProps<{
  visible: boolean;
  preparationId: string;
  readOnly?: boolean;
  workspace: Workspace;
}>();
const emit = defineEmits<{
  "update:visible": [visible: boolean];
  "edit-process": [id: string];
  edit: [preparationId: string];
  "edit-product": [preparation: PreparationCardResponseDto];
  archived: [preparationId: string];
  deleted: [preparationId: string];
}>();
const cardViewOptions = [
  { label: "Стационная карта", value: "card" },
  { label: "Технологическая карта", value: "process" },
];
const showProcess = ref(false);
watch(
  () => [props.visible, props.preparationId],
  () => {
    showProcess.value = false;
  },
);
const companyId = computed(() => props.workspace.company.id);
const venueId = computed(() => props.workspace.venue.id);
const { preparationQuery: createPreparationQuery } = usePreparations(companyId, venueId, {
  list: false,
});
const preparationQuery = createPreparationQuery(() => props.preparationId);
const preparation = computed(() => preparationQuery.data.value ?? null);
const canManage = computed(
  () => !props.readOnly && props.workspace.permissions.includes("manage_products"),
);
const canArchive = computed(
  () => !props.readOnly && props.workspace.permissions.includes("manage_product_archive"),
);
const canDeletePermanently = computed(
  () => !props.readOnly && props.workspace.permissions.includes("delete_products_permanently"),
);
const canExport = computed(() => props.workspace.permissions.includes("export_data"));
const canViewHistory = computed(
  () => !props.readOnly && props.workspace.permissions.includes("view_history"),
);
const drawerPt = {
  header: { class: "!items-start sm:!items-center" },
  title: { style: { fontSize: "1.25rem", fontWeight: "600" } },
  root: { class: "h-full" },
  content: { class: "flex min-h-0 flex-1 flex-col overflow-hidden" },
  pcCloseButton: { root: { class: "!rounded-md" } },
};
const cardPt = { body: { class: "!p-0" }, content: { class: "!p-0" } };
const sectionHeadingStyle = { backgroundColor: "var(--p-surface-50)" };

function requestProcessEdit(): void {
  if (preparation.value) emit("edit-process", preparation.value.id);
}
function requestEdit(): void {
  if (!preparation.value) return;
  emit("edit-product", preparation.value);
  emit("edit", preparation.value.id);
}
const sectionMarkerStyle = { backgroundColor: "var(--p-primary-color)" };
function preparationPath(id: string): string {
  return venueRoute(props.workspace, `preparations/${id}`);
}
</script>
