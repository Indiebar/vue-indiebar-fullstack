<template>
  <Button
    v-tooltip.top="'Часовой пояс'"
    icon="pi pi-clock"
    aria-label="Часовой пояс"
    size="small"
    severity="secondary"
    variant="text"
    class="workspace-action-icon-button"
    @click="open"
  />
  <AppDialog
    v-model:visible="visible"
    modal
    header="Часовой пояс заведения"
    class="dialog-size-sm"
    :draggable="false"
    :close-button-props="{ severity: 'secondary', text: true, rounded: false }"
    :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
  >
    <div class="space-y-3 pt-2">
      <AppMessage severity="warn" :closable="false"
        >При изменении пояса сроки открытых задач будут пересчитаны с сохранением местного
        времени.</AppMessage
      >
      <FloatLabel variant="on">
        <Select
          v-model="zone"
          input-id="venue-time-zone"
          :options="zones"
          filter
          size="small"
          class="w-full"
        />
        <label for="venue-time-zone" class="text-xs">Часовой пояс</label>
      </FloatLabel>
      <AppMessage v-if="error" severity="error" :closable="false">{{ error }}</AppMessage>
      <Button label="Сохранить" size="small" :disabled="!zone" @click="save" />
    </div>
  </AppDialog>
</template>
<script setup lang="ts">
import { ref } from "vue";
import {
  workTasksControllerTimeZone,
  workTasksControllerSetTimeZone,
} from "@indiebar/api-client/work-tasks";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";
const props = defineProps<{ companyId: string; venueId: string }>();
const identity = useIdentityFlow();
const visible = ref(false);
const zone = ref("");
const error = ref("");
const zones = [
  "UTC",
  "Europe/Moscow",
  ...Intl.supportedValuesOf("timeZone").filter((z) => z !== "Europe/Moscow"),
];
async function open() {
  error.value = "";
  try {
    const data = await requestApi(
      workTasksControllerTimeZone(
        props.companyId,
        props.venueId,
        { credentials: "include" },
        identity.apiFetch,
      ),
    );
    zone.value = data.timeZone;
    visible.value = true;
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Не удалось загрузить пояс";
    visible.value = true;
  }
}
async function save() {
  error.value = "";
  try {
    await identity.refreshCsrf();
    await requestApi(
      workTasksControllerSetTimeZone(
        props.companyId,
        props.venueId,
        { timeZone: zone.value },
        { credentials: "include", headers: { "x-csrf-token": identity.csrfToken.value } },
        identity.apiFetch,
      ),
    );
    visible.value = false;
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Не удалось сохранить пояс";
  }
}
</script>
