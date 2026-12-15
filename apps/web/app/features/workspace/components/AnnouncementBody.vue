<template>
  <div class="min-w-0">
    <div ref="bodyContainer" class="announcement-body" @transitionend="handleBodyTransitionEnd">
      <p
        ref="bodyElement"
        :class="['break-words whitespace-pre-line text-xs text-color-secondary']"
      >
        {{ body }}
      </p>
    </div>
    <Button
      v-if="isOverflowing"
      :label="expanded ? 'Свернуть' : 'Читать полностью'"
      :icon="expanded ? 'pi pi-chevron-up' : 'pi pi-chevron-down'"
      icon-pos="right"
      variant="link"
      size="small"
      class="announcement-expand-link !h-auto !min-h-0 !px-0 !py-0 text-xs"
      :aria-expanded="expanded"
      @click="toggleExpanded"
    />
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";

const props = defineProps<{ body: string }>();
const bodyContainer = ref<HTMLElement | null>(null);
const bodyElement = ref<HTMLElement | null>(null);
const expanded = ref(false);
const isOverflowing = ref(false);
let resizeObserver: ResizeObserver | null = null;
let collapsedHeight = 0;

function measureOverflow(): void {
  const element = bodyElement.value;
  if (!element) return;

  const styles = window.getComputedStyle(element);
  const lineHeight = Number.parseFloat(styles.lineHeight);
  collapsedHeight = Number.isFinite(lineHeight)
    ? lineHeight
    : Number.parseFloat(styles.fontSize) * 1.4;
  isOverflowing.value = element.scrollHeight > collapsedHeight + 1;

  if (!expanded.value && bodyContainer.value) {
    bodyContainer.value.style.height = `${collapsedHeight}px`;
  }
}

async function toggleExpanded(): Promise<void> {
  const container = bodyContainer.value;
  const bodyElementValue = bodyElement.value;
  if (!container || !bodyElementValue) {
    expanded.value = !expanded.value;
    return;
  }

  container.style.height = `${container.getBoundingClientRect().height}px`;
  void container.offsetHeight;
  expanded.value = !expanded.value;
  await nextTick();
  container.style.height = `${expanded.value ? bodyElementValue.scrollHeight : collapsedHeight}px`;
}

function handleBodyTransitionEnd(event: TransitionEvent): void {
  const container = bodyContainer.value;
  if (!container || event.propertyName !== "height" || event.target !== container) return;

  if (expanded.value) {
    container.style.height = "auto";
  } else {
    container.style.height = `${collapsedHeight}px`;
  }
}

watch(
  () => props.body,
  async () => {
    expanded.value = false;
    await nextTick();
    measureOverflow();
  },
);

watch(expanded, async (value) => {
  if (value) return;
  await nextTick();
  measureOverflow();
});

onMounted(() => {
  if (!bodyElement.value) return;
  resizeObserver = new ResizeObserver(measureOverflow);
  resizeObserver.observe(bodyElement.value);
  measureOverflow();
});

onBeforeUnmount(() => resizeObserver?.disconnect());
</script>

<style scoped>
.announcement-body {
  overflow: hidden;
  transition: height 240ms ease-in-out;
}

.announcement-expand-link {
  text-decoration: none !important;
  transition: color 160ms ease-in-out;
}

:deep(.announcement-expand-link .p-button-label) {
  text-decoration-color: transparent;
  transition: text-decoration-color 160ms ease-in-out;
}

:deep(.announcement-expand-link .p-button-icon) {
  text-decoration: none !important;
}

.announcement-expand-link:hover :deep(.p-button-label) {
  text-decoration: underline;
  text-decoration-color: currentColor;
}
</style>
