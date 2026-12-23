<template>
  <div class="flex w-full flex-wrap items-center justify-end gap-2">
    <Button
      label="Вернуться"
      icon="pi pi-arrow-left"
      size="small"
      severity="secondary"
      variant="outlined"
      @click="emit('cancel')"
    />
    <div class="flex gap-2">
      <Button
        v-if="step > 0"
        label="Назад"
        size="small"
        severity="secondary"
        variant="outlined"
        @click="emit('previous')"
      />
      <Button v-if="step < 2" label="Далее" size="small" @click="emit('next')" />
      <Button v-else label="Сохранить" size="small" @click="emit('apply')" />
    </div>
  </div>
</template>
<script setup lang="ts">
defineProps<{ step: number }>();
const emit = defineEmits<{ cancel: []; previous: []; next: []; apply: [] }>();
</script>
