<template>
  <DatePicker
    :model-value="value"
    :input-id="inputId"
    date-format="dd.mm.yy"
    :manual-input="false"
    size="small"
    show-icon
    icon-display="input"
    :show-clear="showClear"
    :disabled="disabled"
    :required="required"
    :min-date="minDate"
    :max-date="maxDate"
    class="w-full"
    @update:model-value="value = $event as Date | null"
  />
</template>

<script setup lang="ts">
const value = defineModel<Date | null>({ required: true });
defineProps<{
  inputId: string;
  disabled?: boolean;
  required?: boolean;
  minDate?: Date;
  maxDate?: Date;
  showClear?: boolean;
}>();
</script>
