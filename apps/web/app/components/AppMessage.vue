<template>
  <Message
    :severity="severity"
    :closable="closable"
    :life="life"
    size="small"
    :pt="compactMessagePt"
    @close="emit('close')"
  >
    <slot />
  </Message>
</template>

<script setup lang="ts">
import { compactMessagePt } from "~/utils/primevue-message";

withDefaults(
  defineProps<{
    severity?: "success" | "info" | "warn" | "error" | "secondary" | "contrast";
    closable?: boolean;
    life?: number;
  }>(),
  {
    severity: "info",
    closable: false,
    life: undefined,
  },
);
const emit = defineEmits<{ close: [] }>();
</script>
