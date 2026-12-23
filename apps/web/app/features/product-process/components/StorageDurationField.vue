<template>
  <FloatLabel variant="on">
    <InputNumber
      input-id="process-storage-hours"
      :model-value="numericHours"
      :min="0.001"
      :max="999999"
      :min-fraction-digits="0"
      :max-fraction-digits="3"
      :step="1"
      show-buttons
      button-layout="stacked"
      locale="ru-RU"
      size="small"
      class="w-full"
      @update:model-value="changeHours"
    />
    <label for="process-storage-hours" class="text-xs">Длительность хранения, ч</label>
  </FloatLabel>
</template>
<script setup lang="ts">
import { computed } from "vue";
const hours = defineModel<string>({ default: "" });
const emit = defineEmits<{ validity: [valid: boolean] }>();
const numericHours = computed(() => (hours.value ? Number(hours.value.replace(",", ".")) : null));
function changeHours(value: number | null) {
  const valid = value === null || (Number.isFinite(value) && value > 0 && value <= 999999);
  if (valid) hours.value = value === null ? "" : String(value);
  emit("validity", valid);
}
</script>
