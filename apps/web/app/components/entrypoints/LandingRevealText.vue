<template>
  <span class="landing-reveal-text">
    <span class="sr-only">{{ text }}</span>
    <span aria-hidden="true"
      ><template v-for="(word, index) in words" :key="index"
        >{{ index ? " " : ""
        }}<span
          class="landing-motion-word"
          :style="{ '--landing-word-delay': `${(delay ?? 0) + Math.min(index * 24, 480)}ms` }"
          >{{ word }}</span
        ></template
      ></span
    >
  </span>
</template>

<script setup lang="ts">
const props = defineProps<{ text: string; delay?: number }>();
const words = computed(() => props.text.trim().split(/\s+/));
</script>
