<template>
  <div v-if="enabled" class="flex shrink-0 items-center">
    <Button
      type="button"
      :aria-label="isOpen ? 'Отметить уход со смены' : 'Отметить приход на смену'"
      :loading="busy"
      :disabled="busy || stateQuery.isLoading.value || stateQuery.isError.value"
      size="small"
      severity="primary"
      class="shrink-0"
      @click="punch"
    >
      <template #default>
        <i class="p-button-icon" :class="isOpen ? 'pi pi-stop' : 'pi pi-play'" aria-hidden="true" />
        <span class="lg:hidden">{{ isOpen ? "Закончить" : "Начать" }}</span>
        <span class="hidden lg:inline">{{ isOpen ? "Закончить смену" : "Начать смену" }}</span>
      </template>
    </Button>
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
    <AppDialog
      v-model:visible="errorVisible"
      modal
      header="Не удалось отметить смену"
      class="dialog-size-sm"
      :draggable="false"
      :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
    >
      <AppMessage severity="error" :closable="false">{{ errorMessage }}</AppMessage>
      <template #footer>
        <Button label="Закрыть" size="small" @click="errorVisible = false" />
      </template>
    </AppDialog>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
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
const errorVisible = ref(false);
const errorMessage = ref("");
const minutesSincePreviousEnd = ref(0);
const isOpen = computed(() => Boolean(stateQuery.data.value?.openInterval));
const elapsedLabel = computed(() => formatElapsed(minutesSincePreviousEnd.value));

async function punch(): Promise<void> {
  if (busy.value) return;
  busy.value = true;
  try {
    if (isOpen.value) {
      await attendance.finish();
      return;
    }
    const result = await attendance.start();
    if (result.requiresConfirmation) {
      minutesSincePreviousEnd.value = result.minutesSincePreviousEnd ?? 0;
      confirmationVisible.value = true;
    }
  } catch (cause) {
    showError(cause, "Не удалось отметить смену");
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
  } catch (cause) {
    showError(cause, "Не удалось открыть смену");
  } finally {
    busy.value = false;
  }
}

function showError(cause: unknown, fallback: string): void {
  errorMessage.value = cause instanceof Error ? cause.message : fallback;
  errorVisible.value = true;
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
