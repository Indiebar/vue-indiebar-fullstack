<template>
  <Dialog
    v-model:visible="visible"
    modal
    :close-button-props="{ severity: 'secondary', text: true, rounded: false }"
    v-bind="$attrs"
    :draggable="false"
    :class="size ? 'dialog-size-' + size : undefined"
    :pt="passThrough($attrs.pt)"
  >
    <template v-for="(_, name) in $slots" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import type { DialogPassThroughOptions } from "primevue/dialog";

defineOptions({ inheritAttrs: false });
defineProps<{ size?: "sm" | "md" | "lg" }>();
const visible = defineModel<boolean>("visible", { required: true });

function passThrough(value: unknown): DialogPassThroughOptions {
  const pt = value as DialogPassThroughOptions | undefined;
  return { ...pt, pcCloseButton: pt?.pcCloseButton ?? { root: { class: "!rounded-md" } } };
}
</script>
