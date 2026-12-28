<template>
  <FloatLabel variant="on" class="w-full">
    <DatePicker
      v-model="value"
      :input-id="inputId"
      time-only
      hour-format="24"
      :step-minute="minuteStep"
      :manual-input="true"
      show-icon
      icon-display="input"
      :show-clear="clearable"
      :disabled="disabled"
      :invalid="invalid"
      size="small"
      class="w-full"
      @show="emit('show')"
    >
      <template #inputicon="slotProps">
        <i class="pi pi-clock" @click="slotProps.clickCallback" />
      </template>
    </DatePicker>
    <label :for="inputId" class="text-xs">{{ label }}</label>
  </FloatLabel>
</template>

<script setup lang="ts">
const value = defineModel<Date | null>();
withDefaults(
  defineProps<{
    inputId: string;
    disabled?: boolean;
    invalid?: boolean;
    clearable?: boolean;
    label?: string;
    minuteStep?: number;
  }>(),
  {
    clearable: true,
    invalid: false,
    label: "Введите время",
    minuteStep: 5,
  },
);
const emit = defineEmits<{ show: [] }>();
</script>
