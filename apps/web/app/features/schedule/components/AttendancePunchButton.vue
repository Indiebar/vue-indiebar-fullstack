<template>
  <div v-if="enabled" class="flex shrink-0 items-center">
    <Button
      type="button"
      :icon="isOpen ? 'pi pi-sign-out' : 'pi pi-sign-in'"
      :aria-label="isOpen ? 'Отметить уход со смены' : 'Отметить приход на смену'"
      :loading="busy"
      :disabled="busy || stateQuery.isLoading.value || stateQuery.isError.value"
      size="small"
      severity="secondary"
      variant="outlined"
      class="app-icon-button lg:hidden"
      @click="punch"
    />
    <Button
      type="button"
      :label="isOpen ? 'Уход' : 'Приход'"
      :icon="isOpen ? 'pi pi-sign-out' : 'pi pi-sign-in'"
      :aria-label="isOpen ? 'Отметить уход со смены' : 'Отметить приход на смену'"
      :loading="busy"
      :disabled="busy || stateQuery.isLoading.value || stateQuery.isError.value"
      size="small"
      severity="secondary"
      variant="outlined"
      class="hidden shrink-0 lg:inline-flex"
      @click="punch"
    />
    <AppDialog
      v-model:visible="confirmationVisible"
      modal
      header="Открыть новую смену?"
      class="dialog-size-md"
      :draggable="false"
      :dismissable-mask="!busy"
      :closable="!busy"
      :close-on-escape="!busy"
      :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
    >
      <p class="text-sm text-color-secondary">
        Предыдущая смена закрыта {{ elapsedLabel }}. Вы уверены, что хотите открыть новую смену?
      </p>
      <template #footer>
        <Button
          label="Отмена"
          severity="secondary"
          variant="text"
          size="small"
          :disabled="busy"
          @click="confirmationVisible = false"
        />
        <Button label="Открыть смену" size="small" :loading="busy" @click="confirmStart" />
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useToast } from "primevue/usetoast";
import { useAttendancePunch } from "../composables/useAttendancePunch";

const props = defineProps<{
  companyId: string;
  venueId: string;
  role: "bartender" | "senior_bartender" | "bar_manager" | "chef_bartender";
}>();
const enabled = computed(() => props.role !== "bar_manager" && props.role !== "chef_bartender");
const attendance = useAttendancePunch(props.companyId, props.venueId, enabled.value);
const stateQuery = attendance.stateQuery;
const busy = ref(false);
const confirmationVisible = ref(false);
const minutesSincePreviousEnd = ref(0);
const toast = useToast();
const isOpen = computed(() => Boolean(stateQuery.data.value?.openInterval));
const elapsedLabel = computed(() => formatElapsed(minutesSincePreviousEnd.value));

async function punch(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    if (isOpen.value) {
      await attendance.finish();
      toast.add({ severity: "success", summary: "Уход отмечен", life: 3000 });
      return;
    }
    const result = await attendance.start();
    if (result.requiresConfirmation) {
      minutesSincePreviousEnd.value = result.minutesSincePreviousEnd ?? 0;
      confirmationVisible.value = true;
    } else {
      toast.add({ severity: "success", summary: "Приход отмечен", life: 3000 });
    }
  } catch (cause) {
    toast.add({
      severity: "error",
      summary: cause instanceof Error ? cause.message : "Не удалось отметить смену",
      life: 5000,
    });
  } finally {
    busy.value = false;
  }
}

async function confirmStart(): Promise<void> {
  busy.value = true;
  try {
    const result = await attendance.start(true);
    if (result.requiresConfirmation) throw new Error("Не удалось подтвердить начало смены");
    confirmationVisible.value = false;
    toast.add({ severity: "success", summary: "Новая смена открыта", life: 3000 });
  } catch (cause) {
    toast.add({
      severity: "error",
      summary: cause instanceof Error ? cause.message : "Не удалось открыть смену",
      life: 5000,
    });
  } finally {
    busy.value = false;
  }
}

function formatElapsed(minutes: number): string {
  if (minutes < 1) return "менее минуты назад";
  if (minutes < 60) return `${minutes} ${plural(minutes, "минуту", "минуты", "минут")} назад`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours} ${plural(hours, "час", "часа", "часов")}${remainingMinutes ? ` ${remainingMinutes} ${plural(remainingMinutes, "минуту", "минуты", "минут")}` : ""} назад`;
}

function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
</script>
