<template>
  <FloatLabel variant="on">
    <IconField class="w-full">
      <InputIcon class="pi pi-search" />
      <AutoComplete
        input-id="product-search"
        :model-value="inputValue"
        :suggestions="suggestions"
        :loading="loading"
        option-label="name"
        append-to="self"
        :overlay-style="{ width: '100%' }"
        :min-length="2"
        complete-on-focus
        :force-selection="false"
        :delay="0"
        size="small"
        show-clear
        fluid
        class="w-full"
        aria-label="Поиск продукции"
        :pt="{ pcInputText: { root: { maxlength: 160 } } }"
        @update:model-value="updateText"
        @complete="complete"
        @option-select="selectOption"
      >
        <template #option="{ option }">
          <div class="flex w-full min-w-0 items-center gap-2 text-sm font-normal">
            <span class="flex min-w-0 flex-1 items-center gap-1 font-medium">
              <span class="truncate">{{ option.name }}</span>
              <i
                class="pi pi-arrow-up-right shrink-0 text-[var(--p-primary-color)]"
                aria-hidden="true"
              />
            </span>
            <span class="flex shrink-0 items-center gap-1">
              <AppTag
                v-if="option.workflowStatus"
                :value="option.workflowStatus === 'ACTIVE' ? 'Активен' : 'Проработка'"
                :severity="option.workflowStatus === 'ACTIVE' ? 'success' : 'warn'"
              />
              <AppTag :value="categoryLabel(option.type)" severity="secondary" />
            </span>
          </div>
        </template>
        <template #empty>
          <span class="text-xs text-color-secondary">
            {{
              error
                ? "Не удалось выполнить поиск. Попробуйте ещё раз."
                : "По вашему запросу ничего не найдено"
            }}
          </span>
        </template>
      </AutoComplete>
    </IconField>
    <label for="product-search" class="text-xs">Поиск</label>
  </FloatLabel>
</template>

<script setup lang="ts">
import IconField from "primevue/iconfield";
import InputIcon from "primevue/inputicon";
import type { WorkspaceSearchItem } from "../composables/useWorkspaceProductSearch";

const props = defineProps<{
  searchText: string;
  items: WorkspaceSearchItem[];
  loading: boolean;
  ready: boolean;
  error: boolean;
}>();
const emit = defineEmits<{
  "update:searchText": [value: string];
  select: [item: WorkspaceSearchItem];
}>();
const suggestions = ref<WorkspaceSearchItem[]>([]);
const pending = ref(false);
const inputValue = ref<string | WorkspaceSearchItem>(props.searchText);
watch(
  () => props.searchText,
  (value) => (inputValue.value = value),
);

function updateText(value: string | WorkspaceSearchItem | null): void {
  inputValue.value = value ?? "";
  if (typeof value !== "object" || value === null) emit("update:searchText", value ?? "");
}

function complete(event: { query: string }): void {
  if (event.query.trim().length < 2) return;
  pending.value = true;
  publishSuggestions();
}

function publishSuggestions(): void {
  if (!pending.value || props.loading || !props.ready) return;
  suggestions.value = [...props.items];
  pending.value = false;
}

watch(() => [props.items, props.loading, props.ready], publishSuggestions, { flush: "post" });

function selectOption(event: { value: WorkspaceSearchItem }): void {
  pending.value = false;
  void nextTick(() => (inputValue.value = props.searchText));
  emit("select", event.value);
}

function categoryLabel(type: string): string {
  const labels: Record<string, string> = {
    COCKTAIL: "Коктейль",
    PREPARATION: "Полуфабрикат",
    GARNISH: "Гарнир",
  };
  return labels[type] ?? "Продукция";
}
</script>
