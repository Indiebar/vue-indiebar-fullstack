<template>
  <FloatLabel variant="on" class="w-full min-w-0">
    <AutoComplete
      :model-value="inputValue"
      :input-id="inputId"
      :suggestions="products"
      option-label="name"
      size="small"
      :invalid="invalid"
      :delay="250"
      :loading="searchQuery.isFetching.value"
      :min-length="2"
      append-to="self"
      :overlay-style="{ width: '100%' }"
      :force-selection="false"
      show-clear
      fluid
      class="w-full"
      aria-label="Поиск продукта для списания"
      @update:model-value="updateInput"
      @complete="search"
      @option-select="selectProduct"
    >
      <template #option="{ option }">
        <div class="whitespace-nowrap py-1">
          {{ option.name }}{{ option.status === "ARCHIVED" ? " · Архив" : "" }}
        </div>
      </template>
      <template #empty>
        <span class="text-xs text-color-secondary">
          {{
            searchQuery.isError.value
              ? "Не удалось выполнить поиск. Попробуйте ещё раз."
              : searchText.trim().length < 2
                ? "Введите не менее двух символов"
                : searchQuery.isFetching.value
                  ? "Ищем продукт…"
                  : "По вашему запросу ничего не найдено"
          }}
        </span>
      </template>
    </AutoComplete>
    <label :for="inputId" class="text-xs">Продукт</label>
  </FloatLabel>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useQuery } from "@tanstack/vue-query";
import type { WriteoffProductSearchHttpDto } from "@indiebar/api-client";
import { writeoffsControllerSearch } from "@indiebar/api-client/writeoffs";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

const props = defineProps<{
  companyId: string;
  venueId: string;
  inputId: string;
  invalid?: boolean;
}>();
const selectedProduct = defineModel<WriteoffProductSearchHttpDto | null>({ default: null });
const inputValue = ref<string | WriteoffProductSearchHttpDto>(selectedProduct.value ?? "");
const identity = useIdentityFlow();
const searchText = ref("");
const searchQuery = useQuery({
  queryKey: computed(() => [
    "writeoff-product-search",
    props.companyId,
    props.venueId,
    searchText.value,
  ]),
  enabled: computed(() => searchText.value.trim().length >= 2),
  retry: false,
  queryFn: async ({ signal }) => {
    const response = await writeoffsControllerSearch(
      props.companyId,
      props.venueId,
      { query: searchText.value.trim() },
      { credentials: "include", signal },
      identity.apiFetch,
    );
    return requestApi<WriteoffProductSearchHttpDto[]>(Promise.resolve(response));
  },
});
const products = computed(() => searchQuery.data.value ?? []);

function search(event: { query: string }) {
  searchText.value = event.query;
}

function updateInput(value: string | WriteoffProductSearchHttpDto | null) {
  inputValue.value = value ?? "";
  if (typeof value === "string" || value === null) {
    if (selectedProduct.value) selectedProduct.value = null;
    return;
  }
  selectedProduct.value = value;
}

function selectProduct(event: { value: WriteoffProductSearchHttpDto }) {
  selectedProduct.value = event.value;
  inputValue.value = event.value;
}
</script>
