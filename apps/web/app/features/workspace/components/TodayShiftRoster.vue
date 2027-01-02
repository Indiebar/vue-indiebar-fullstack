<template>
  <section
    class="w-full min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2"
    :aria-labelledby="headingId"
  >
    <header class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 lg:flex">
      <div class="col-span-1 flex min-w-0 items-center gap-2 lg:contents">
        <i class="pi pi-calendar text-sm text-primary" aria-hidden="true" />
        <h2
          :id="headingId"
          class="min-w-0 flex-1 truncate text-sm font-semibold lg:flex-none lg:whitespace-nowrap"
        >
          {{ title }}
        </h2>
        <Divider
          v-if="!canPunch && !isLoading && !isError"
          layout="vertical"
          class="!hidden !mx-0 !my-0 self-stretch xl:!flex lg:order-1"
        />
        <span
          v-if="!canPunch && !isLoading && !isError"
          class="ml-auto shrink-0 whitespace-nowrap text-xs text-color-secondary lg:order-4 lg:text-sm"
        >
          {{ shifts.length }} {{ employeeWord(shifts.length) }}
        </span>
      </div>
      <div class="col-start-2 row-start-1 ml-auto flex shrink-0 items-center gap-1 lg:order-last">
        <AttendancePunchButton
          v-if="canPunch"
          :company-id="companyId"
          :venue-id="venueId"
          :role="role"
        />
        <Button
          :icon="collapsed ? 'pi pi-chevron-down' : 'pi pi-chevron-up'"
          :aria-label="collapsed ? 'Развернуть смену' : 'Свернуть смену'"
          :aria-expanded="!collapsed"
          size="small"
          severity="secondary"
          variant="text"
          class="workspace-action-icon-button shrink-0"
          @click="collapsed = !collapsed"
        />
      </div>
      <div v-if="!canPunch" class="col-span-2 hidden items-center gap-1 xl:contents">
        <Button
          icon="pi pi-chevron-left"
          aria-label="Предыдущий день"
          size="small"
          severity="secondary"
          variant="text"
          :disabled="!canGoPrevious"
          class="workspace-action-icon-button shrink-0 lg:order-2"
          @click="previousDay"
        />
        <span class="whitespace-nowrap text-xs text-color-secondary lg:order-2 lg:text-sm">
          {{ formattedDate }}
        </span>
        <Button
          icon="pi pi-chevron-right"
          aria-label="Следующий день"
          size="small"
          severity="secondary"
          variant="text"
          :disabled="!canGoNext"
          class="workspace-action-icon-button shrink-0 lg:order-2"
          @click="nextDay"
        />
      </div>
      <Divider
        v-if="!canPunch && !isLoading && !isError"
        layout="vertical"
        class="!hidden !mx-0 !my-0 self-stretch xl:!flex lg:order-3"
      />
    </header>

    <Transition name="dashboard-collapse">
      <div v-if="!collapsed" class="dashboard-collapse">
        <div class="space-y-2">
          <div v-if="isError" class="min-w-0">
            <AppMessage severity="error" :closable="false">
              Не удалось загрузить смены. Обновите страницу и попробуйте ещё раз.
            </AppMessage>
          </div>
          <LoadingIndicator v-else-if="isLoading" />
          <p v-else-if="!shifts.length" class="text-xs text-color-secondary">
            {{ isToday ? "На сегодня смены не назначены." : "На этот день смены не назначены." }}
          </p>
          <DataTable
            v-else
            :value="shifts"
            data-key="membershipId"
            size="small"
            :show-headers="false"
            class="today-shift-roster-table text-sm"
            :pt="tablePt"
          >
            <Column field="fullName" header="Сотрудник" body-class="whitespace-nowrap">
              <template #body="{ data }">
                <span class="roster-name-full">{{ data.fullName }}</span>
                <span class="roster-name-compact">{{ compactEmployeeName(data.fullName) }}</span>
              </template>
            </Column>
            <Column
              field="roleLabel"
              header="Роль"
              :style="{ width: '1%', whiteSpace: 'nowrap' }"
              body-class="whitespace-nowrap"
            >
              <template #body="{ data }">
                <AppTag :value="data.roleLabel" severity="secondary" />
              </template>
            </Column>
            <Column
              field="shiftName"
              header="Смена"
              :style="{ width: '1%', whiteSpace: 'nowrap' }"
              body-class="whitespace-nowrap"
            >
              <template #body="{ data }">
                <AppTag :value="data.shiftName" :severity="data.attendanceSeverity" />
              </template>
            </Column>
            <Column
              field="time"
              header="Время"
              :style="{ width: '1%', whiteSpace: 'nowrap' }"
              body-class="today-shift-roster-time hidden whitespace-nowrap tabular-nums md:table-cell"
            />
          </DataTable>
        </div>
      </div>
    </Transition>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, toRef } from "vue";
import type { Workspace } from "~/types/user-workspaces";
import { useTodayShiftRoster } from "~/features/schedule/composables/useTodayShiftRoster";
import AttendancePunchButton from "~/features/schedule/components/AttendancePunchButton.vue";

const props = defineProps<{ companyId: string; venueId: string; role: Workspace["role"] }>();
const headingId = useId();
const canPunch = computed(() => props.role === "bartender" || props.role === "senior_bartender");
const collapsed = ref(false);
const { date, isToday, title, canGoPrevious, canGoNext, monthQuery, nextDay, previousDay, shifts } =
  useTodayShiftRoster(toRef(props, "companyId"), toRef(props, "venueId"));
const formattedDate = computed(() =>
  new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(`${date.value}T00:00:00`),
  ),
);
const isLoading = computed(() => monthQuery.isPending.value || monthQuery.isFetching.value);
const isError = computed(() => monthQuery.isError.value);
const tablePt = {
  root: {
    style: {
      "--p-datatable-border-color": "var(--p-content-border-color)",
    },
  },
  headerCell: {
    class: "whitespace-nowrap px-1 py-0.5 text-sm",
    style: {
      borderTop: "0",
      borderRight: "0",
      borderLeft: "0",
      borderBottom: "1px solid var(--p-content-border-color)",
      fontWeight: "400",
    },
  },
  bodyCell: {
    class: "px-1 py-0.5 text-sm",
    style: {
      borderTop: "0",
      borderRight: "0",
      borderLeft: "0",
      borderBottom: "1px solid var(--p-content-border-color)",
    },
  },
};

function compactEmployeeName(fullName: string): string {
  const nameParts = fullName.trim().split(/\s+/);
  if (nameParts.length < 2) return fullName;

  const surname = nameParts.pop()!;
  const initial = surname[0];
  return initial ? `${nameParts[0]} ${initial.toLocaleUpperCase("ru-RU")}.` : fullName;
}

function employeeWord(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "сотрудник";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "сотрудника";
  return "сотрудников";
}
</script>

<style scoped>
.roster-name-full {
  display: none;
}

.roster-name-compact {
  display: inline;
}

@media (min-width: 48rem) and (max-width: 63.99rem), (min-width: 80rem) {
  .roster-name-full {
    display: inline;
  }

  .roster-name-compact {
    display: none;
  }
}

@media (min-width: 64rem) and (max-width: 79.99rem) {
  :deep(.today-shift-roster-table .today-shift-roster-time) {
    display: none;
    width: 0 !important;
    padding: 0 !important;
    border: 0 !important;
  }
}

:deep(.today-shift-roster-table .p-datatable-tbody > tr:last-child > td) {
  border-bottom: 0;
}

:deep(.today-shift-roster-table .p-datatable-thead > tr:first-child > th:first-child) {
  border-top-left-radius: var(--p-border-radius-md);
}

:deep(.today-shift-roster-table .p-datatable-thead > tr:first-child > th:last-child) {
  border-top-right-radius: var(--p-border-radius-md);
}

:deep(.today-shift-roster-table .p-datatable-tbody > tr:last-child > td:first-child) {
  border-bottom-left-radius: var(--p-border-radius-md);
}

:deep(.today-shift-roster-table .p-datatable-tbody > tr:last-child > td:last-child) {
  border-bottom-right-radius: var(--p-border-radius-md);
}
</style>
