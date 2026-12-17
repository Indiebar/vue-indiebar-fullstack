<template>
  <FloatLabel variant="on" class="w-full">
    <DatePicker
      v-model="value"
      :input-id="inputId"
      time-only
      hour-format="24"
      :step-minute="5"
      :manual-input="true"
      show-icon
      icon-display="input"
      show-clear
      :disabled="disabled"
      size="small"
      class="w-full"
      @show="emit('show')"
    >
      <template #inputicon="slotProps">
        <i class="pi pi-clock" @click="slotProps.clickCallback" />
      </template>
    </DatePicker>
    <label :for="inputId" class="text-xs">Введите время</label>
  </FloatLabel>
</template>

<script setup lang="ts">
const value = defineModel<Date | null>();
defineProps<{ inputId: string; disabled?: boolean }>();
const emit = defineEmits<{ show: [] }>();
</script>
