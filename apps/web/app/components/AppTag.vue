<template>
  <Tag :value="value" :severity="severity" :pt="compactTagPt"><slot /></Tag>
</template>

<script setup lang="ts">
import { compactTagPt } from "~/utils/primevue-tag";

withDefaults(
  defineProps<{
    value?: string;
    severity?: "secondary" | "success" | "info" | "warn" | "danger" | "contrast";
  }>(),
  {
    severity: "secondary",
    value: undefined,
  },
);
</script>
