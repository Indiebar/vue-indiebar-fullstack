<template>
  <section
    class="w-full min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2"
    aria-labelledby="venue-work-tasks-title"
  >
    <header class="flex min-w-0 items-center gap-2">
      <div class="flex min-w-0 flex-1 items-center gap-2">
        <i class="pi pi-check-square text-sm text-primary" aria-hidden="true" />
        <h2 id="venue-work-tasks-title" class="min-w-0 flex-1 truncate text-sm font-semibold">
          Командные задачи
        </h2>
      </div>
      <div class="flex shrink-0 items-center gap-1">
        <Button v-if="canManage" label="Создать задачу" size="small" @click="edit()" />
        <Button
          :icon="collapsed ? 'pi pi-chevron-down' : 'pi pi-chevron-up'"
          :aria-label="collapsed ? 'Развернуть командные задачи' : 'Свернуть командные задачи'"
          :aria-expanded="!collapsed"
          size="small"
          severity="secondary"
          variant="text"
          class="workspace-action-icon-button"
          @click="collapsed = !collapsed"
        />
      </div>
    </header>
    <Transition name="dashboard-collapse">
      <div v-if="!collapsed" class="dashboard-collapse min-w-0">
        <div class="min-w-0 space-y-2">
          <AppMessage v-if="error" severity="error" :closable="false">{{ error }}</AppMessage>
          <LoadingIndicator v-if="query.isLoading.value" />
          <AppMessage v-else-if="query.isError.value" severity="error" :closable="false">
            Не удалось загрузить задачи.
          </AppMessage>
          <p v-else-if="!tasks.length" class="text-xs text-color-secondary">Пока задач нет.</p>
          <ul v-else class="min-w-0 space-y-2">
            <li
              v-for="task in tasks"
              :key="task.id"
              class="flex w-full min-w-0 items-center gap-2 rounded-lg border border-[var(--p-content-border-color)] px-2 py-0 transition-colors hover:bg-[color-mix(in_srgb,var(--p-primary-100)_70%,var(--p-content-background))]"
            >
              <Checkbox
                v-if="task.status === 'OPEN' && task.members.some((m) => m.userId === userId)"
                binary
                size="small"
                :model-value="false"
                class="cursor-pointer"
                aria-label="Выполнить задачу"
                @update:model-value="complete(task.id)"
              />
              <Button
                unstyled
                type="button"
                :aria-label="`Открыть задачу «${task.title}»`"
                class="flex w-0 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-left focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary"
                @click="open(task)"
              >
                <i v-if="task.status === 'COMPLETED'" class="pi pi-check shrink-0 text-primary" />
                <span class="min-w-0 flex-1 truncate text-sm">{{ task.title }}</span>
                <span v-if="task.changed" class="shrink-0 text-xs text-primary">Изменено</span>
                <span class="size-2 shrink-0 rounded-full" :class="deadlineColor(task)" />
                <span class="shrink-0 whitespace-nowrap text-xs text-color-secondary">{{
                  deadline(task)
                }}</span>
              </Button>
            </li>
          </ul>
        </div>
      </div>
    </Transition>
    <AppDrawer
      v-model:visible="detailsVisible"
      :header="selected?.title ?? ''"
      :close-button-props="{ severity: 'secondary', text: true, rounded: false }"
      :pt="{
        header: { class: '!items-start sm:!items-center' },
        title: { style: { fontSize: '1.25rem', fontWeight: '600' } },
        root: { class: 'h-full' },
        content: { class: 'flex min-h-0 flex-1 flex-col' },
        pcCloseButton: { root: { class: '!rounded-md' } },
      }"
      position="right"
      class="drawer-size-sm"
    >
      <div v-if="selected" class="flex min-h-0 flex-1 flex-col gap-3">
        <div class="min-h-0 flex-1 space-y-3 overflow-y-auto">
          <AppMessage
            v-if="confirmAction === 'close'"
            severity="warn"
            :closable="false"
            :pt="{
              ...compactMessagePt,
              text: { class: 'w-full space-y-2', style: compactMessagePt.text.style },
            }"
          >
            <p>Чтобы закрыть задачу без выполнения, укажите причину.</p>
            <FloatLabel variant="on" class="block w-full pt-1">
              <Textarea
                id="task-close-reason"
                v-model="reason"
                size="small"
                rows="3"
                maxlength="500"
                class="w-full resize-none"
              />
              <label for="task-close-reason" class="text-xs">Причина</label>
            </FloatLabel>
          </AppMessage>
          <div v-if="selected.description" class="flex justify-between gap-2 text-sm">
            <span>Описание:</span
            ><span class="whitespace-pre-wrap text-right">{{ selected.description }}</span>
          </div>
          <div class="flex justify-between gap-2 text-sm">
            <span>Исполнитель:</span
            ><span class="text-right">{{
              selected.assignment === "ALL" ? "Все" : assignmentLabel(selected.assignment)
            }}</span>
          </div>
          <div v-if="selected.assignment === 'SHIFT'" class="flex justify-between gap-2 text-sm">
            <span>Смена:</span
            ><span class="text-right">{{
              shifts.find((shift) => shift.value === selected?.shiftCode)?.label
            }}</span>
          </div>
          <div
            v-if="selected.assignment === 'DATE' || selected.assignment === 'SHIFT'"
            class="flex justify-between gap-2 text-sm"
          >
            <span>Кто должен выполнить:</span
            ><span class="text-right">{{
              selected.mode === "EACH" ? "Каждый" : "Достаточно одного"
            }}</span>
          </div>
          <div class="flex justify-between gap-2 text-sm">
            <span>Срок исполнения:</span><span class="text-right">{{ deadline(selected) }}</span>
          </div>
          <div
            v-if="selected.events.find((event) => event.kind === 'created')"
            class="flex justify-between gap-2 text-sm"
          >
            <span>Дата создания:</span><span class="text-right">{{ createdDate(selected) }}</span>
          </div>
          <div
            v-for="member in ['ALL', 'DATE'].includes(selected.assignment) ? [] : selected.members"
            :key="member.id"
            class="flex items-center gap-2 text-sm"
          >
            {{ memberName(member) }}
            {{
              selected.recipients.some((r) => r.memberId === member.id && r.completedAt) ? "✓" : ""
            }}
            <Button
              v-if="
                canManage &&
                selected.status === 'COMPLETED' &&
                selected.recipients.some((r) => r.memberId === member.id && r.completedAt)
              "
              label="Вернуть"
              size="small"
              variant="text"
              @click="act(selected.id, 'return', undefined, member.id)"
            />
          </div>
          <div
            v-for="(event, index) in taskDetailsEvents"
            :key="`${event.kind}-${event.createdAt}-${index}`"
            class="space-y-2 text-sm"
          >
            <template v-if="event.kind === 'updated' || event.kind === 'rescheduled'">
              <div class="flex justify-between gap-2">
                <span>Отредактировал:</span><span class="text-right">{{ event.actorName }}</span>
              </div>
              <div class="flex justify-between gap-2">
                <span>Дата изменения:</span>
                <span class="text-right">{{
                  new Date(event.createdAt).toLocaleString("ru-RU")
                }}</span>
              </div>
              <div v-if="event.data.reason" class="flex justify-between gap-2">
                <span>Причина переноса:</span
                ><span class="whitespace-pre-wrap text-right">{{ event.data.reason }}</span>
              </div>
              <div
                v-if="changeLabels(event.data, event.kind).length"
                class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2"
              >
                <span>Изменения:</span>
                <div class="space-y-1 text-right">
                  <p v-for="change in changeLabels(event.data, event.kind)" :key="change">
                    {{ change }}
                  </p>
                </div>
              </div>
            </template>
            <p v-else class="text-xs text-color-secondary">
              {{ eventLabel(event.kind) }} · {{ event.actorName }} ·
              {{ new Date(event.createdAt).toLocaleString("ru-RU") }} {{ event.data.reason }}
            </p>
          </div>
          <FloatLabel v-if="canReportTask && confirmAction !== 'close'" variant="on" class="w-full">
            <InputText
              id="task-obstacle-reason"
              v-model="reason"
              class="w-full"
              maxlength="500"
              size="small"
              :invalid="reasonAttempted && !reason.trim()"
            />
            <label for="task-obstacle-reason" class="text-xs">Причина</label>
          </FloatLabel>
          <div v-if="completionEvents.length" class="space-y-2">
            <div
              v-for="event in completionEvents"
              :key="`${event.kind}-${event.createdAt}`"
              class="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm"
              :style="{
                borderColor: 'var(--p-content-border-color)',
                backgroundColor: 'var(--p-surface-100)',
              }"
            >
              <span class="text-xs text-color-secondary">{{ eventLabel(event.kind) }}</span>
              <span class="text-xs text-color-secondary">
                {{ event.actorName }} · {{ new Date(event.createdAt).toLocaleString("ru-RU") }}
              </span>
            </div>
          </div>
        </div>
        <div v-if="!confirmAction" class="flex flex-wrap justify-end gap-2">
          <Button
            v-if="canReportTask"
            label="Выполнить"
            size="small"
            @click="complete(selected.id)"
          />
          <Button
            v-if="canReportTask"
            label="Не выполнена"
            size="small"
            severity="secondary"
            @click="reportNotCompleted(selected.id)"
          />
          <Button
            v-if="canManage && selected.status === 'OPEN'"
            label="Изменить"
            size="small"
            class="whitespace-nowrap"
            @click="edit(selected)"
          />
          <Button
            v-if="canManage && selected.status === 'OPEN'"
            label="Закрыть без выполнения"
            size="small"
            class="whitespace-nowrap"
            severity="danger"
            @click="confirmAction = 'close'"
          />
          <Button
            v-if="canManage && selected.status === 'COMPLETED'"
            label="Удалить"
            size="small"
            severity="danger"
            @click="confirmAction = 'delete'"
          />
        </div>
        <div v-if="confirmAction" class="flex flex-wrap justify-end gap-2">
          <AppMessage v-if="confirmAction === 'delete'" severity="warn" :closable="false"
            >Подтвердите удаление задачи.</AppMessage
          >
          <Button
            label="Подтвердить"
            size="small"
            severity="danger"
            :disabled="confirmAction === 'close' && !reason.trim()"
            @click="act(selected.id, confirmAction, reason)"
          />
          <Button
            label="Отмена"
            size="small"
            variant="text"
            @click="
              confirmAction = '';
              reason = '';
            "
          />
        </div>
      </div>
    </AppDrawer>
    <AppDialog
      v-model:visible="formVisible"
      modal
      :draggable="false"
      :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
      :close-button-props="{ severity: 'secondary', text: true, rounded: false }"
      :dismissable-mask="true"
      :header="editingId ? 'Изменить задачу' : 'Новая задача команды'"
      class="dialog-size-md"
    >
      <div v-if="formError" class="py-1">
        <AppMessage severity="error" :closable="false">{{ formError }}</AppMessage>
      </div>
      <AppMessage v-if="employeeOff" severity="warn" :closable="false" class="mb-2">
        Сотрудник в этот день не работает.
        <a :href="scheduleUrl" target="_blank" rel="noopener noreferrer" class="underline"
          >Открыть график</a
        >
      </AppMessage>
      <form class="space-y-3 pt-2" @submit.prevent="submit">
        <FloatLabel class="w-full" variant="on"
          ><InputText
            id="task-title"
            v-model="form.title"
            class="w-full"
            size="small"
            maxlength="200"
          /><label for="task-title" class="text-xs">Название</label></FloatLabel
        >
        <FloatLabel class="w-full" variant="on"
          ><Textarea
            id="task-description"
            v-model="form.description"
            class="w-full"
            rows="3"
            style="resize: none"
            maxlength="2000"
            size="small"
          /><label for="task-description" class="text-xs">Описание</label></FloatLabel
        >
        <div
          class="grid gap-2"
          :class="
            form.assignment === 'SHIFT' && form.shiftCode
              ? 'grid-cols-3'
              : ['MEMBERS', 'SHIFT'].includes(form.assignment ?? '')
                ? 'grid-cols-2'
                : 'grid-cols-1'
          "
        >
          <FloatLabel class="w-full" variant="on"
            ><Select
              v-model="form.assignment"
              input-id="task-assignment"
              :options="assignments"
              option-label="label"
              option-value="value"
              class="w-full"
              size="small"
              @update:model-value="resetAssignment"
            /><label for="task-assignment" class="text-xs">Исполнитель</label></FloatLabel
          >
          <FloatLabel v-if="form.assignment === 'SHIFT'" variant="on" class="w-full">
            <Select
              v-model="form.shiftCode"
              input-id="task-shift"
              :options="shifts"
              option-label="label"
              option-value="value"
              size="small"
              class="w-full"
            />
            <label for="task-shift" class="text-xs">Смена</label>
          </FloatLabel>
          <FloatLabel v-if="form.assignment === 'MEMBERS'" variant="on" class="w-full">
            <Select
              v-model="employeeId"
              input-id="task-members"
              :options="candidateList"
              option-label="label"
              option-value="id"
              size="small"
              class="w-full"
            />
            <label for="task-members" class="text-xs">Сотрудник</label>
          </FloatLabel>
          <FloatLabel
            v-if="form.assignment === 'DATE' || (form.assignment === 'SHIFT' && form.shiftCode)"
            variant="on"
            class="w-full"
          >
            <Select
              v-model="form.mode"
              input-id="task-mode"
              :options="modes"
              option-label="label"
              option-value="value"
              size="small"
              class="w-full"
            />
            <label for="task-mode" class="text-xs">Кто должен выполнить</label>
          </FloatLabel>
        </div>
        <div class="grid grid-cols-2 gap-2 pt-2">
          <FloatLabel variant="on" class="w-full">
            <AppDatePicker v-model="taskDate" input-id="task-date" show-clear class="w-full" />
            <label for="task-date" class="text-xs">Дата</label>
          </FloatLabel>
          <TimePicker v-model="taskTime" input-id="task-time" />
        </div>
        <FloatLabel
          v-if="editingId && (form.dueDate !== originalDate || form.time !== originalTime)"
          class="w-full"
          variant="on"
        >
          <Textarea
            id="task-reschedule-reason"
            v-model="form.rescheduleReason"
            rows="3"
            maxlength="500"
            class="w-full resize-none"
            size="small"
          />
          <label for="task-reschedule-reason" class="text-xs">Причина переноса</label>
        </FloatLabel>
        <div class="flex justify-end">
          <Button
            type="submit"
            label="Сохранить"
            size="small"
            :disabled="
              !form.title.trim() ||
              !form.dueDate ||
              !form.assignment ||
              ((form.assignment === 'DATE' || form.assignment === 'SHIFT') && !form.mode) ||
              (form.assignment === 'SHIFT' && !form.shiftCode) ||
              (form.assignment === 'MEMBERS' && !form.memberIds.length) ||
              save.isPending.value ||
              !!(
                editingId &&
                (form.dueDate !== originalDate || form.time !== originalTime) &&
                !form.rescheduleReason.trim()
              )
            "
          />
        </div>
      </form>
    </AppDialog>
    <div v-if="undoId" class="mt-2 flex items-center justify-between gap-2">
      <span class="text-xs">Задача выполнена</span>
      <Button label="Отменить" size="small" variant="text" @click="undo" />
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, toRef } from "vue";
import { useQuery } from "@tanstack/vue-query";
import { workTasksControllerAvailability } from "@indiebar/api-client/work-tasks";
import { requestApi } from "~/utils/api-response";
import { compactMessagePt } from "~/utils/primevue-message";
import { venueRouteFromParams } from "~/utils/workspace-route";
import type { WorkTaskActionDto, WorkTaskDto, WorkTaskInputDto } from "@indiebar/api-client";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { useWorkTasks } from "~/features/workspace/composables/useWorkTasks";

const props = defineProps<{ companyId: string; venueId: string; canManage: boolean }>();
const { query, candidates, save, action } = useWorkTasks(
  toRef(props, "companyId"),
  toRef(props, "venueId"),
);
const identity = useIdentityFlow();
function memberName(member: WorkTaskDto["members"][number]) {
  return (member.user.profile as { fullName?: string } | null)?.fullName ?? member.userId;
}
const eventLabels: Record<string, string> = {
  rescheduled: "Перенесена",
  composition_completed: "Выполнено",
  created: "Создана",
  updated: "Изменена",
  complete: "Выполнено",
  undo: "Отменено",
  return: "Возвращена в работу",
  obstacle: "Препятствие",
  not_completed: "Не выполнена",
  close: "Закрыта",
  delete: "Удалена",
  transfer: "Передана",
};
function eventLabel(kind: string) {
  return eventLabels[kind] ?? kind;
}
function changeLabels(data: Record<string, unknown>, eventKind?: string) {
  const before = data.before as Record<string, unknown> | null;
  const after = data.after as Record<string, unknown> | null;
  if (!before || !after) return [];
  const labels: Record<string, string> = {
    title: "Название",
    description: "Описание",
    dueDate: "Дата",
    dueMinute: "Время",
    assignment: "Назначение",
    shiftCode: "Тип смены",
    mode: "Режим",
    memberNames: "Исполнители",
  };
  const display = (value: unknown, key: string): string => {
    if (key === "dueMinute" && typeof value === "number")
      return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
    if (key === "dueDate" && typeof value === "string")
      return value.slice(0, 10).split("-").reverse().join(".");
    return Array.isArray(value)
      ? value.join(", ") || "Без исполнителя"
      : value == null
        ? "—"
        : String(value);
  };
  const dateChanged =
    display(before.dueDate, "dueDate") !== display(after.dueDate, "dueDate") ||
    display(before.dueMinute, "dueMinute") !== display(after.dueMinute, "dueMinute");
  const assignmentChanged = ["assignment", "shiftCode", "mode"].some(
    (key) => display(before[key], key) !== display(after[key], key),
  );
  const dateBasedRecipientsChanged =
    eventKind === "rescheduled" &&
    dateChanged &&
    !assignmentChanged &&
    ["DATE", "SHIFT"].includes(String(before.assignment));
  return Object.entries(labels)
    .filter(([key]) => key !== "memberNames" || !dateBasedRecipientsChanged)
    .filter(([key]) => display(before[key], key) !== display(after[key], key))
    .map(([key, label]) => `${label}: ${display(before[key], key)} → ${display(after[key], key)}`);
}
const userId = computed(() => identity.currentUser.value?.id);
const tasks = computed(() => query.data.value ?? []);
const collapsed = ref(false);
const assignments = [
  { label: "Все сотрудники", value: "ALL" },
  { label: "Все сотрудники на смене", value: "DATE" },
  { label: "Смена внутри дня", value: "SHIFT" },
  { label: "Сотрудник", value: "MEMBERS" },
];
const shifts = [
  { label: "Утро", value: "MORNING" },
  { label: "День", value: "DAY" },
  { label: "Вечер", value: "EVENING" },
  { label: "Ночь", value: "NIGHT" },
];
const modes = [
  { label: "Каждый должен выполнить", value: "EACH" },
  { label: "Достаточно одного", value: "ONE" },
];
const candidateList = computed(() =>
  (
    (candidates.data.value ?? []) as Array<{
      id: string;
      user: { profile: { fullName: string } | null };
    }>
  ).map((m) => ({ id: m.id, label: m.user.profile?.fullName ?? m.id })),
);
const detailsVisible = ref(false);
const formVisible = ref(false);
const formError = ref("");
const editingId = ref<string>();
const originalDate = ref("");
const originalTime = ref("");
const selectedId = ref<string>();
const selected = computed(() => tasks.value.find((t) => t.id === selectedId.value));
const completionEventKinds = ["complete", "undo", "composition_completed"];
const taskDetailsEvents = computed(
  () =>
    selected.value?.events.filter(
      (event) => event.kind !== "created" && !completionEventKinds.includes(event.kind),
    ) ?? [],
);
const completionEvents = computed(
  () => selected.value?.events.filter((event) => completionEventKinds.includes(event.kind)) ?? [],
);
const canReportTask = computed(() => {
  const task = selected.value;
  return (
    task?.status === "OPEN" &&
    task.members.some(
      (member) =>
        member.userId === userId.value &&
        !task.recipients.some(
          (recipient) => recipient.memberId === member.id && recipient.completedAt,
        ),
    )
  );
});
const reason = ref("");
const reasonAttempted = ref(false);
const error = ref("");
const confirmAction = ref<"close" | "delete" | "">("");
const undoId = ref("");
let timer: ReturnType<typeof setTimeout> | undefined;
let clock: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  clock = setInterval(() => {
    void query.refetch();
  }, 30_000);
});
const emptyForm = () => ({
  title: "",
  description: "",
  assignment: undefined as WorkTaskInputDto["assignment"] | undefined,
  shiftCode: undefined as WorkTaskInputDto["shiftCode"],
  memberIds: [] as string[],
  mode: undefined as WorkTaskInputDto["mode"] | undefined,
  dueDate: "",
  time: "",
  rescheduleReason: "",
});
const form = ref(emptyForm());
function resetAssignment() {
  form.value.shiftCode = undefined;
  form.value.memberIds = [];
  form.value.mode = undefined;
}
const employeeId = computed({
  get: () => form.value.memberIds[0] ?? null,
  set: (id: string | null) => {
    form.value.memberIds = id ? [id] : [];
  },
});
const availability = useQuery({
  queryKey: computed(() => [
    "task-employee-availability",
    props.companyId,
    props.venueId,
    form.value.dueDate,
    employeeId.value,
  ]),
  enabled: computed(
    () =>
      formVisible.value &&
      form.value.assignment === "MEMBERS" &&
      !!employeeId.value &&
      !!form.value.dueDate,
  ),
  retry: false,
  queryFn: ({ signal }) =>
    requestApi(
      workTasksControllerAvailability(
        props.companyId,
        props.venueId,
        { date: form.value.dueDate, memberId: employeeId.value! },
        { credentials: "include", signal },
        identity.apiFetch,
      ),
    ),
});
const employeeOff = computed(() => {
  return (
    formVisible.value &&
    form.value.assignment === "MEMBERS" &&
    !!employeeId.value &&
    availability.data.value?.working === false
  );
});
const route = useRoute();
const scheduleUrl = computed(() =>
  venueRouteFromParams(String(route.params.companyId), String(route.params.venueId), "schedule"),
);

const taskDate = computed<Date | null>({
  get: () => (form.value.dueDate ? new Date(form.value.dueDate + "T12:00:00") : null),
  set: (value) => {
    form.value.dueDate = value
      ? [
          value.getFullYear(),
          String(value.getMonth() + 1).padStart(2, "0"),
          String(value.getDate()).padStart(2, "0"),
        ].join("-")
      : "";
  },
});
const taskTime = computed<Date | null>({
  get: () => (form.value.time ? new Date("2000-01-01T" + form.value.time + ":00") : null),
  set: (value) => {
    form.value.time = value
      ? String(value.getHours()).padStart(2, "0") +
        ":" +
        String(value.getMinutes()).padStart(2, "0")
      : "";
  },
});

function assignmentLabel(value: string) {
  return assignments.find((a) => a.value === value)?.label ?? value;
}
function createdAt(task: WorkTaskDto) {
  return new Date(task.events.find((event) => event.kind === "created")!.createdAt);
}
function createdDate(task: WorkTaskDto) {
  return createdAt(task).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
function deadline(task: WorkTaskDto) {
  const date = task.dueDate.slice(0, 10).split("-").reverse().join(".");
  const minute = task.dueMinute;
  return minute == null
    ? date
    : date +
        ", " +
        String(Math.floor(minute / 60)).padStart(2, "0") +
        ":" +
        String(minute % 60).padStart(2, "0");
}
function deadlineColor(task: WorkTaskDto) {
  if (task.status === "COMPLETED") return "bg-green-500";
  return task.deadlineState === "RED"
    ? "bg-red-500"
    : task.deadlineState === "YELLOW"
      ? "bg-yellow-500"
      : "bg-green-500";
}
function open(task: WorkTaskDto) {
  selectedId.value = task.id;
  detailsVisible.value = true;
  reason.value = "";
  reasonAttempted.value = false;
  confirmAction.value = "";
  if (task.changed) void act(task.id, "seen");
}
function edit(task?: WorkTaskDto) {
  editingId.value = task?.id;
  originalDate.value = task?.dueDate.slice(0, 10) ?? "";
  form.value = task
    ? {
        title: task.title,
        description: task.description,
        assignment: task.assignment as WorkTaskInputDto["assignment"],
        shiftCode: (task.shiftCode ?? "MORNING") as NonNullable<WorkTaskInputDto["shiftCode"]>,
        memberIds: task.members.map((m) => m.id),
        mode: task.mode as WorkTaskInputDto["mode"],
        dueDate: task.dueDate.slice(0, 10),
        rescheduleReason: "",
        time:
          task.dueMinute == null
            ? ""
            : String(Math.floor(task.dueMinute / 60)).padStart(2, "0") +
              ":" +
              String(task.dueMinute % 60).padStart(2, "0"),
      }
    : emptyForm();
  originalTime.value = form.value.time;
  detailsVisible.value = false;
  formVisible.value = true;
  void candidates.refetch();
}
async function submit() {
  formError.value = "";
  error.value = "";
  if (
    !form.value.assignment ||
    (["DATE", "SHIFT"].includes(form.value.assignment) && !form.value.mode)
  )
    return;
  const { time, rescheduleReason, ...data } = form.value;
  const [hours, minutes] = time.split(":").map(Number);
  try {
    await save.mutateAsync({
      id: editingId.value,
      data: {
        ...data,
        assignment: form.value.assignment,
        mode:
          form.value.assignment === "MEMBERS"
            ? "ONE"
            : form.value.assignment === "ALL"
              ? "EACH"
              : form.value.mode!,
        ...(editingId.value && rescheduleReason.trim()
          ? { rescheduleReason: rescheduleReason.trim() }
          : {}),
        dueMinute: time ? hours! * 60 + minutes! : undefined,
      },
    });
    formVisible.value = false;
  } catch (e) {
    formError.value = e instanceof Error ? e.message : "Не удалось сохранить задачу";
  }
}
async function act(id: string, operation: string, comment?: string, memberId?: string) {
  error.value = "";
  try {
    await action.mutateAsync({
      id,
      data: { action: operation as WorkTaskActionDto["action"], reason: comment, memberId },
    });
    reason.value = "";
    confirmAction.value = "";
    if (operation === "close" || operation === "delete" || operation === "not_completed")
      detailsVisible.value = false;
    return true;
  } catch (e) {
    error.value = e instanceof Error ? e.message : "Не удалось изменить задачу";
    return false;
  }
}
async function reportNotCompleted(id: string) {
  reasonAttempted.value = true;
  if (!reason.value.trim()) return;
  await act(id, "not_completed", reason.value);
}
async function complete(id: string) {
  if (!(await act(id, "complete"))) return;
  undoId.value = id;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    undoId.value = "";
  }, 5000);
}
async function undo() {
  if (undoId.value) await act(undoId.value, "undo");
  undoId.value = "";
}
onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
  if (clock) clearInterval(clock);
});
</script>
