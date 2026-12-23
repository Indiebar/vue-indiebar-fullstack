<template>
  <div class="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
    <FloatLabel variant="on">
      <InputText id="classic-number" v-model="details.number" size="small" fluid :maxlength="100" />
      <label for="classic-number" class="text-xs">Номер карты</label>
    </FloatLabel>
    <FloatLabel variant="on">
      <InputText
        id="classic-source"
        v-model="details.source"
        fluid
        size="small"
        :maxlength="1000"
      />
      <label for="classic-source" class="text-xs">Источник рецептуры</label>
    </FloatLabel>
  </div>
</template>
<script setup lang="ts">
import type { ClassicDetails } from "../types";
const details = defineModel<ClassicDetails>({ required: true });
</script>
