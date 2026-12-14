<template>
  <div :key="stateKey" class="landing-panel-motion">
    <slot />
  </div>
</template>

<script setup lang="ts">
defineProps<{ stateKey?: string }>();
</script>

<style scoped>
.landing-panel-motion {
  min-width: 0;
  animation: landing-panel-reveal 600ms cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.landing-panel-motion :deep(form > *),
.landing-panel-motion :deep(.space-y-4 > li) {
  animation: landing-panel-reveal 500ms cubic-bezier(0.22, 1, 0.36, 1) 40ms backwards;
}

.landing-panel-motion :deep(form > :nth-child(2)),
.landing-panel-motion :deep(.space-y-4 > li:nth-child(2)) {
  animation-delay: 80ms;
}

.landing-panel-motion :deep(form > :nth-child(3)),
.landing-panel-motion :deep(.space-y-4 > li:nth-child(3)) {
  animation-delay: 120ms;
}

.landing-panel-motion :deep(form > :nth-child(4)),
.landing-panel-motion :deep(.space-y-4 > li:nth-child(4)) {
  animation-delay: 160ms;
}

.landing-panel-motion :deep(form > :nth-child(n + 5)),
.landing-panel-motion :deep(.space-y-4 > li:nth-child(n + 5)) {
  animation-delay: 200ms;
}

@keyframes landing-panel-reveal {
  from {
    opacity: 0;
    translate: 0 var(--landing-panel-distance, 1rem);
  }
  to {
    opacity: 1;
    translate: 0 0;
  }
}

@media (max-width: 63.999rem) {
  .landing-panel-motion {
    --landing-panel-distance: 0.375rem;
  }

  .landing-panel-motion,
  .landing-panel-motion :deep(form > *),
  .landing-panel-motion :deep(.space-y-4 > li) {
    animation-duration: 350ms;
  }
}

@media (prefers-reduced-motion: reduce) {
  .landing-panel-motion,
  .landing-panel-motion :deep(form > *),
  .landing-panel-motion :deep(.space-y-4 > li) {
    animation: none;
  }
}
</style>
