<template>
  <Drawer
    v-model:visible="visible"
    position="right"
    :close-button-props="{ severity: 'secondary', text: true, rounded: false }"
    v-bind="$attrs"
    :class="[size ? 'drawer-size-' + size : undefined, { 'drawer-has-footer': $slots.footer }]"
    :pt="passThrough($attrs.pt)"
  >
    <template v-for="(_, name) in $slots" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps" />
    </template>
  </Drawer>
</template>

<script setup lang="ts">
import type { DrawerPassThroughOptions } from "primevue/drawer";

defineOptions({ inheritAttrs: false });
defineProps<{ size?: "xs" | "sm" | "md" | "lg" }>();
const visible = defineModel<boolean>("visible", { required: true });

function passThrough(value: unknown): DrawerPassThroughOptions {
  const pt = value as DrawerPassThroughOptions | undefined;
  return { ...pt, pcCloseButton: pt?.pcCloseButton ?? { root: { class: "!rounded-md" } } };
}
</script>
