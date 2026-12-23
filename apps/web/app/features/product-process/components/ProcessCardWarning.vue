<template>
  <AppMessage v-if="review" severity="warn" :closable="false">
    <div>
      Технологическая карта изменилась. Проверьте описание приготовления.
      <button
        v-if="canManage"
        type="button"
        class="inline-message-action ml-1 cursor-pointer text-[var(--p-primary-color)] hover:underline focus-visible:underline disabled:opacity-60"
        :disabled="saving"
        @click="acknowledge"
      >
        Проверено
      </button>
    </div>
    <p v-if="error">{{ error }}</p>
  </AppMessage>
  <AppMessage v-if="pendingInputs" severity="warn" :closable="false">
    Количество ингредиента изменилось. Откройте ТК и проверьте выделенные количества входов
    операций.
  </AppMessage>
  <AppMessage v-if="pendingMass" severity="warn" :closable="false">
    Откройте ТК и проверьте брутто и нетто ингредиентов в граммах или килограммах.
  </AppMessage>
</template>
<script setup lang="ts">
import { ref, watch } from "vue";
import { useProductProcess } from "../composables/useProductProcess";
import type { ProcessCard } from "../types";

const props = defineProps<{
  companyId: string;
  venueId: string;
  productId: string;
  canManage: boolean;
}>();
const api = useProductProcess();
const review = ref(false);
const pendingInputs = ref(false);
const pendingMass = ref(false);
const saving = ref(false);
const error = ref("");
async function acknowledge() {
  saving.value = true;
  error.value = "";
  try {
    const card = await api.acknowledge(
      api.path(props.companyId, props.venueId, props.productId),
      "station",
    );
    review.value = card?.draft.reviewOrigin === "station" || card?.draft.reviewOrigin === "both";
  } catch (reason) {
    error.value = reason instanceof Error ? reason.message : "Не удалось подтвердить проверку.";
  } finally {
    saving.value = false;
  }
}
watch(
  () => [props.companyId, props.venueId, props.productId] as const,
  async ([company, venue, product], _, onCleanup) => {
    let active = true;
    onCleanup(() => {
      active = false;
    });
    review.value = false;
    pendingInputs.value = false;
    pendingMass.value = false;
    try {
      const card: ProcessCard | null = await api.request(api.path(company, venue, product));
      if (active) {
        review.value =
          card?.draft.reviewOrigin === "station" || card?.draft.reviewOrigin === "both";
        pendingInputs.value = Boolean(
          card?.draft.operations.some((operation) =>
            operation.inputs.some((input) => input.needsReview),
          ),
        );
        pendingMass.value = Boolean(
          card?.draft.ingredients?.some(
            (row) =>
              !row.amount ||
              !row.netAmount ||
              !["г", "кг"].includes(row.unit) ||
              !["г", "кг"].includes(row.netUnit) ||
              row.netNeedsReview,
          ),
        );
      }
    } catch {
      // Ошибку загрузки показывает просмотр технологической карты.
    }
  },
  { immediate: true },
);
</script>
