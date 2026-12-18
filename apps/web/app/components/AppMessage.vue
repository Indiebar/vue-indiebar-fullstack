<template>
  <div
    v-if="severity === 'error' || severity === 'warn'"
    :class="['min-w-0 max-w-full shrink-0 px-px pt-px pb-[10px]', $attrs.class]"
    :style="$attrs.style"
  >
    <Message
      v-bind="messageAttrs()"
      :severity="severity"
      :closable="closable"
      :life="life"
      size="small"
      :pt="attrs.pt ?? boundedMessagePt"
      class="min-w-0 max-w-full"
      @close="emit('close')"
    >
      <slot />
    </Message>
  </div>
  <Message
    v-else
    v-bind="$attrs"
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
import { useAttrs } from "vue";
import { compactMessagePt } from "~/utils/primevue-message";

defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const boundedMessagePt = {
  ...compactMessagePt,
  contentWrapper: { class: "min-w-0 max-w-full" },
  content: { class: "min-w-0 max-w-full" },
  text: { ...compactMessagePt.text, class: "min-w-0 break-words" },
};
function messageAttrs() {
  return Object.fromEntries(
    Object.entries(attrs).filter(([key]) => key !== "class" && key !== "style"),
  );
}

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
