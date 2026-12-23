<template>
  <Textarea v-model="value" size="small" fluid class="block resize-none overflow-y-auto" />
</template>

<script setup lang="ts">
const value = defineModel<string>({ required: true });
</script>
