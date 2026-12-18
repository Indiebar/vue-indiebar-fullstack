<template>
  <Button
    type="button"
    icon="pi pi-times"
    severity="secondary"
    variant="text"
    size="small"
    class="!h-8 !w-8 !rounded-md !p-0"
    :aria-label="label"
  />
</template>

<script setup lang="ts">
defineProps<{ label: string }>();
</script>
