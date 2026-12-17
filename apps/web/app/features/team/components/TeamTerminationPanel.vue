<template>
  <section class="space-y-4">
    <h2 class="text-base font-semibold">Увольнение сотрудника</h2>
    <div class="pt-2">
      <FloatLabel variant="on">
        <Select
          v-model="selectedMemberId"
          input-id="team-page-termination-member"
          :options="employeeOptions"
          option-label="label"
          option-value="id"
          size="small"
          class="w-full"
          :disabled="busy || !employeeOptions.length"
        />
        <label for="team-page-termination-member" class="text-xs">Сотрудник</label>
      </FloatLabel>
    </div>
    <div class="flex items-end gap-2 pt-2">
      <FloatLabel variant="on" class="min-w-0 flex-1">
        <AppDatePicker
          v-model="terminationDate"
          input-id="team-page-termination-date"
          show-clear
          :min-date="today"
          class="w-full"
          :disabled="busy || !selectedMember"
        />
        <label for="team-page-termination-date" class="text-xs">Дата увольнения</label>
      </FloatLabel>
      <Button
        label="Уволить"
        severity="danger"
        size="small"
        :disabled="busy || !selectedMember || !terminationDate"
        @click="requestTermination"
      />
    </div>
    <AppMessage v-if="error" severity="error" :closable="false">{{ error }}</AppMessage>
    <Divider />
    <section class="space-y-3">
      <h3 class="text-sm font-semibold">Ожидают увольнения</h3>
      <p v-if="!scheduledDepartures.length" class="text-xs text-color-secondary">
        Нет запланированных увольнений
      </p>
      <ul v-else class="divide-y divide-surface overflow-hidden rounded-lg border border-surface">
        <li
          v-for="member in scheduledDepartures"
          :key="member.id"
          class="flex flex-wrap items-center gap-2 p-3 text-sm"
        >
          <span class="min-w-0 flex-1 font-medium">{{ member.fullName }}</span>
          <AppTag :value="roleLabel(member.role)" severity="secondary" />
          <span class="w-full text-right text-color-secondary">
            {{ formatDate(member.terminationDate!) }}
          </span>
        </li>
      </ul>
    </section>
    <AppDialog
      v-model:visible="confirmationVisible"
      modal
      :closable="!busy"
      :close-on-escape="!busy"
      :dismissable-mask="!busy"
      header="Подтвердить увольнение"
      class="dialog-size-md"
      :pt="{
        title: { style: { fontSize: '1rem', fontWeight: '600' } },
        pcCloseButton: { root: { class: '!rounded-md' } },
      }"
      :draggable="false"
    >
      <div v-if="selectedMember && terminationDate" class="space-y-4">
        <p class="text-sm">
          {{ selectedMember.fullName }} потеряет доступ к заведению с
          {{ formatDate(toDateKey(terminationDate)).replace(/г\.$/, "года") }}. Смены и статусы с
          этой даты будут очищены; комментарии и история сохраняются.
        </p>
        <AppMessage v-if="taskChoices.length" severity="warn" :closable="false"
          >У сотрудника есть рабочие задачи с даты увольнения. Выберите нового исполнителя или
          снимите назначение.</AppMessage
        >
        <div v-for="task in taskChoices" :key="task.id" class="space-y-1">
          <p class="text-sm">{{ task.title }}</p>
          <Select
            v-model="task.memberId"
            :options="replacementOptions"
            option-label="label"
            option-value="id"
            placeholder="Выберите исполнителя"
            size="small"
            class="w-full"
          />
        </div>
        <AppMessage v-if="error" severity="error" :closable="false">{{ error }}</AppMessage>
        <div class="flex justify-end gap-2">
          <Button
            label="Отмена"
            severity="secondary"
            variant="text"
            size="small"
            :disabled="busy"
            @click="confirmationVisible = false"
          />
          <Button
            label="Уволить"
            severity="danger"
            size="small"
            :loading="busy"
            :disabled="busy || taskChoices.some((task) => !task.memberId)"
            @click="confirmTermination"
          />
        </div>
      </div>
    </AppDialog>
  </section>
</template>

<script setup lang="ts">
import type { TeamMember, VenueRole } from "../composables/useVenueTeam";
import type { Workspace } from "~/types/user-workspaces";
import { workTasksControllerList } from "@indiebar/api-client/work-tasks";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

const props = defineProps<{
  members: TeamMember[];
  workspace: Workspace;
  endMembership: (
    membershipId: string,
    terminationDate: string,
    taskTransfers?: Array<{ taskId: string; memberId: string | null }>,
  ) => Promise<void>;
}>();
const identity = useIdentityFlow();
const taskChoices = ref<Array<{ id: string; title: string; memberId?: string }>>([]);
const replacementOptions = computed(() => [
  { id: "none", label: "Оставить без исполнителя" },
  ...props.members
    .filter(
      (member) =>
        member.id !== selectedMemberId.value &&
        !member.terminationDate &&
        member.role !== "BAR_MANAGER",
    )
    .map((member) => ({ id: member.id, label: member.fullName })),
]);
const selectedMemberId = ref<string | null>(null);
const terminationDate = ref<Date | null>(null);
const confirmationVisible = ref(false);
const busy = ref(false);
const error = ref("");
const today = new Date();
const employeeOptions = computed(() =>
  props.members
    .filter((member) => !member.isCurrentUser && !member.terminationDate)
    .map((member) => ({
      id: member.id,
      label: `${member.fullName} · ${roleLabel(member.role)}`,
    })),
);
const selectedMember = computed<TeamMember | null>(
  () => props.members.find(({ id }) => id === selectedMemberId.value) ?? null,
);
const scheduledDepartures = computed(() =>
  props.members.filter((member) => Boolean(member.terminationDate)),
);

async function requestTermination(): Promise<void> {
  if (!selectedMember.value || !terminationDate.value) return;
  error.value = "";
  taskChoices.value = [];
  if (props.workspace.permissions.includes("manage_work_tasks")) {
    busy.value = true;
    try {
      const tasks = await requestApi(
        workTasksControllerList(
          props.workspace.company.id,
          props.workspace.venue.id,
          { credentials: "include" },
          identity.apiFetch,
        ),
      );
      taskChoices.value = tasks
        .filter(
          (task) =>
            task.status === "OPEN" &&
            task.assignment === "MEMBERS" &&
            task.dueDate.slice(0, 10) >= toDateKey(terminationDate.value!) &&
            task.recipients.some(
              (recipient) =>
                recipient.memberId === selectedMemberId.value && !recipient.completedAt,
            ),
        )
        .map((task) => ({ id: task.id, title: task.title }));
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : "Не удалось загрузить рабочие задачи";
      return;
    } finally {
      busy.value = false;
    }
  }
  confirmationVisible.value = true;
}

async function confirmTermination(): Promise<void> {
  if (!selectedMember.value || !terminationDate.value) return;
  busy.value = true;
  error.value = "";
  try {
    await props.endMembership(
      selectedMember.value.id,
      toDateKey(terminationDate.value),
      taskChoices.value.map((task) => ({
        taskId: task.id,
        memberId: task.memberId === "none" ? null : task.memberId!,
      })),
    );
    confirmationVisible.value = false;
    selectedMemberId.value = null;
    terminationDate.value = null;
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "Не удалось уволить сотрудника";
  } finally {
    busy.value = false;
  }
}

function roleLabel(role: VenueRole): string {
  return {
    BARTENDER: "Бармен",
    BARBACK: "Барбек",
    TRAINEE: "Стажёр",
    SENIOR_BARTENDER: "Старший бармен",
    BAR_MANAGER: "Бар-менеджер",
  }[role];
}

function toDateKey(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function formatDate(value: string): string {
  const [yearText, monthText, dayText] = value.split("-");
  if (!yearText || !monthText || !dayText) return value;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  return new Intl.DateTimeFormat("ru-RU", { dateStyle: "long" }).format(
    new Date(year, month - 1, day),
  );
}
</script>
