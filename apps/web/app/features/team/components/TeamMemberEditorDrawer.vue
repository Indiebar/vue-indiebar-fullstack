<template>
  <AppDrawer
    v-model:visible="visible"
    :dismissable="!busy"
    :close-button-props="{ disabled: busy, severity: 'secondary', text: true, rounded: false }"
    position="right"
    class="drawer-size-sm h-screen max-h-screen h-dvh max-h-dvh"
    :pt="{
      pcCloseButton: { root: { class: '!rounded-md' } },
      content: { class: '!flex !min-h-0 !flex-col !overflow-hidden' },
    }"
  >
    <template #header="{ class: titleClass }">
      <span :class="[titleClass, 'leading-none']">Управление сотрудником</span>
    </template>
    <template v-if="member">
      <form
        id="team-member-editor-form"
        class="flex min-h-0 flex-1 flex-col gap-3"
        @submit.prevent="save"
      >
        <AppMessage v-if="roleChanged" severity="warn" :closable="false" class="shrink-0">
          При смене должности персональные права заменятся правами новой роли.
        </AppMessage>
        <div class="shrink-0 flex flex-col gap-3 pt-2">
          <FloatLabel variant="on">
            <InputText
              :model-value="member.fullName"
              input-id="team-member-name"
              readonly
              size="small"
              class="w-full"
            />
            <label for="team-member-name" class="text-xs">Сотрудник</label>
          </FloatLabel>

          <div
            v-if="member.availableRoles.length"
            class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2"
          >
            <FloatLabel variant="on">
              <Select
                v-model="role"
                input-id="team-member-role"
                :options="availableRoles"
                option-label="label"
                option-value="value"
                size="small"
                class="w-full"
                :disabled="busy"
              />
              <label for="team-member-role" class="text-xs">Должность</label>
            </FloatLabel>
            <Button
              label="Подтвердить"
              size="small"
              :loading="busy"
              :disabled="busy || !roleChanged"
              @click="emit('confirm-role', role)"
            />
          </div>
          <FloatLabel v-if="member.role !== 'BAR_MANAGER'" variant="on">
            <MultiSelect
              v-model="responsibilityAreaIds"
              input-id="team-member-responsibility-areas"
              aria-label="Выберите зону ответственности"
              :options="responsibilityAreas"
              option-label="name"
              option-value="id"
              :show-toggle-all="false"
              size="small"
              class="w-full"
              :disabled="busy"
              :pt="{ pcOptionCheckbox: { root: { class: '!hidden' } } }"
            >
              <template #option="{ option, selected }">
                <div class="flex items-center gap-2">
                  <Checkbox
                    :model-value="selected"
                    binary
                    size="small"
                    class="pointer-events-none"
                    :pt="{ root: { 'aria-hidden': true }, input: { tabindex: -1 } }"
                  />
                  <span>{{ option.name }}</span>
                </div>
              </template>
            </MultiSelect>
            <label for="team-member-responsibility-areas" class="text-xs"
              >Выберите зону ответственности</label
            >
          </FloatLabel>
          <div
            v-if="member.role !== 'BAR_MANAGER' && canManageResponsibilityAreas"
            class="space-y-2"
          >
            <div class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <FloatLabel variant="on">
                <InputText
                  id="team-responsibility-area-new-name"
                  v-model="newAreaName"
                  size="small"
                  class="w-full"
                  :disabled="busy"
                  @keydown.enter.prevent="createArea"
                />
                <label for="team-responsibility-area-new-name" class="text-xs"
                  >Добавить зону ответственности</label
                >
              </FloatLabel>
              <Button
                label="Добавить"
                size="small"
                :loading="busy"
                :disabled="busy || !newAreaName.trim()"
                @click="createArea"
              />
            </div>
            <ul v-if="customResponsibilityAreas.length" class="space-y-1">
              <li
                v-for="area in customResponsibilityAreas"
                :key="area.id"
                class="flex min-w-0 items-center gap-1"
              >
                <template v-if="editingAreaId === area.id">
                  <FloatLabel variant="on" class="min-w-0 flex-1">
                    <InputText
                      :id="`team-responsibility-area-${area.id}`"
                      v-model="editingAreaName"
                      size="small"
                      class="w-full"
                      :disabled="busy"
                      @keydown.enter.prevent="renameArea(area.id)"
                    />
                    <label :for="`team-responsibility-area-${area.id}`" class="text-xs"
                      >Название зоны</label
                    >
                  </FloatLabel>
                  <Button
                    icon="pi pi-check"
                    severity="secondary"
                    variant="text"
                    size="small"
                    aria-label="Сохранить название зоны"
                    :disabled="busy || !editingAreaName.trim()"
                    @click="renameArea(area.id)"
                  />
                  <Button
                    icon="pi pi-times"
                    severity="secondary"
                    variant="text"
                    size="small"
                    aria-label="Отменить переименование зоны"
                    :disabled="busy"
                    @click="editingAreaId = ''"
                  />
                </template>
                <template v-else>
                  <span class="min-w-0 flex-1 truncate text-sm">{{ area.name }}</span>
                  <Button
                    icon="pi pi-pencil"
                    severity="secondary"
                    variant="text"
                    size="small"
                    :aria-label="`Переименовать зону ${area.name}`"
                    :disabled="busy"
                    @click="startRename(area)"
                  />
                  <Button
                    icon="pi pi-trash"
                    severity="danger"
                    variant="text"
                    size="small"
                    :aria-label="`Удалить зону ${area.name}`"
                    :disabled="busy"
                    @click="requestDelete(area)"
                  />
                </template>
              </li>
            </ul>
            <p v-else class="text-xs text-color-secondary">Пользовательских зон пока нет.</p>
          </div>
        </div>
        <Divider v-if="member.role !== 'BAR_MANAGER'" class="!my-0 shrink-0" />

        <AppMessage v-if="error" severity="error" :closable="false" class="shrink-0">{{
          error
        }}</AppMessage>

        <h3 class="shrink-0 text-sm font-medium">Разрешения сотрудника</h3>

        <div class="min-h-0 flex-1 overflow-y-auto">
          <div class="flex flex-col gap-0.5">
            <div class="flex flex-col gap-0.5">
              <div
                v-if="member.canManageFullManagementPackage"
                class="flex items-center gap-2 text-sm"
              >
                <ToggleSwitch
                  v-model="hasFullManagementPackage"
                  input-id="team-full-management-package"
                  :disabled="busy || roleChanged"
                  class="scale-75 origin-left"
                />
                <label for="team-full-management-package" class="text-xs"
                  >Все права заведения</label
                >
              </div>
              <p
                v-if="
                  !member.canManagePermissionOverrides &&
                  member.role !== 'BAR_MANAGER' &&
                  !roleChanged
                "
                class="text-sm text-color-secondary"
              >
                {{ permissionNames(member.permissions) || "Разрешений нет" }}
              </p>
              <template v-else-if="shouldShowPermissionToggles">
                <div
                  v-for="permission in availablePermissionOptions"
                  :key="permission.value"
                  class="flex items-center gap-2 text-sm"
                >
                  <ToggleSwitch
                    :model-value="permissions.includes(permission.value)"
                    :input-id="`team-permission-${permission.value}`"
                    :disabled="busy || roleChanged || !canEditPermissions"
                    class="scale-75 origin-left"
                    @update:model-value="setPermission(permission.value, $event)"
                  />
                  <label :for="`team-permission-${permission.value}`" class="text-xs">
                    {{ permission.label }}
                  </label>
                </div>
              </template>
              <p v-else class="text-sm text-color-secondary">
                {{ permissionNames(member.permissions) || "Разрешений нет" }}
              </p>
            </div>
          </div>
        </div>
      </form>
    </template>
    <template v-if="member" #footer>
      <div class="flex justify-end gap-2">
        <Button
          label="Отмена"
          severity="secondary"
          variant="text"
          size="small"
          :disabled="busy"
          @click="requestClose"
        />
        <Button
          type="submit"
          form="team-member-editor-form"
          label="Сохранить"
          size="small"
          :loading="busy"
          :disabled="
            busy ||
            roleChanged ||
            (!permissionsChanged && !packageChanged && !responsibilityAreasChanged)
          "
        />
      </div>
    </template>
  </AppDrawer>
  <AppDialog
    v-model:visible="deleteAreaDialogVisible"
    modal
    header="Удалить зону ответственности?"
    class="dialog-size-sm"
    :close-button-props="{ severity: 'secondary', text: true, rounded: false }"
    :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
    :draggable="false"
  >
    <div v-if="areaToDelete" class="space-y-3 pt-2">
      <p class="text-sm">
        Зона «{{ areaToDelete.name }}» будет удалена у всех назначенных сотрудников.
      </p>
      <div class="flex justify-end gap-2">
        <Button
          label="Отмена"
          severity="secondary"
          variant="text"
          size="small"
          @click="deleteAreaDialogVisible = false"
        />
        <Button label="Удалить" severity="danger" size="small" @click="deleteArea" />
      </div>
    </div>
  </AppDialog>
</template>

<script setup lang="ts">
import type {
  PermissionCode,
  TeamMember,
  UpdateTeamMemberInput,
  VenueResponsibilityArea,
  VenueRole,
} from "../composables/useVenueTeam";

const props = defineProps<{
  member: TeamMember | null;
  responsibilityAreas: VenueResponsibilityArea[];
  canManageResponsibilityAreas: boolean;
  busy: boolean;
  error: string;
}>();
const emit = defineEmits<{
  close: [];
  "confirm-role": [role: VenueRole];
  save: [input: UpdateTeamMemberInput];
  "create-area": [name: string];
  "rename-area": [areaId: string, name: string];
  "delete-area": [areaId: string];
}>();
const visible = computed({
  get: () => props.member !== null,
  set: (value: boolean) => {
    if (!value) requestClose();
  },
});
const role = ref<VenueRole>("BARTENDER");
const permissions = ref<PermissionCode[]>([]);
const hasFullManagementPackage = ref(false);
const responsibilityAreaIds = ref<string[]>([]);
const newAreaName = ref("");
const editingAreaId = ref("");
const editingAreaName = ref("");
const deleteAreaDialogVisible = ref(false);
const areaToDelete = ref<VenueResponsibilityArea | null>(null);
const customResponsibilityAreas = computed(() =>
  props.responsibilityAreas.filter((area) => !area.isBuiltIn),
);
const availableRoles: Array<{ label: string; value: VenueRole }> = [
  { label: "Бармен", value: "BARTENDER" },
  { label: "Барбек", value: "BARBACK" },
  { label: "Стажёр", value: "TRAINEE" },
  { label: "Старший бармен", value: "SENIOR_BARTENDER" },
  { label: "Бар-менеджер", value: "BAR_MANAGER" },
];
const permissionOptions = [
  {
    label: "Просмотр архивной продукции",
    value: "view_archive",
  },
  {
    label: "Создание и редактирование продукции",
    value: "manage_products",
  },
  {
    label: "Архивирование и восстановление продукции",
    value: "manage_product_archive",
  },
  {
    label: "Безвозвратное удаление продукции",
    value: "delete_products_permanently",
  },
  {
    label: "Скачивание техкарт и архива",
    value: "export_data",
  },
  {
    label: "Приглашение сотрудников",
    value: "invite_employees",
  },
  {
    label: "Приглашение для создания заведения",
    value: "invite_bar_manager",
  },
  {
    label: "Изменение должностей и состава команды",
    value: "manage_team",
  },
  {
    label: "Выдача и отзыв прав сотрудников",
    value: "manage_delegated_permissions",
  },
  {
    label: "Управление объявлениями",
    value: "manage_announcements",
  },
  {
    label: "Управление шаблонами чек-листов",
    value: "manage_checklists",
  },
  {
    label: "Изменение графика сотрудников",
    value: "manage_schedule",
  },
  {
    label: "Создание и назначение задач",
    value: "manage_work_tasks",
  },
] satisfies Array<{ label: string; value: PermissionCode }>;
const permissionLabels: Record<string, string> = {
  ...Object.fromEntries(permissionOptions.map(({ value, label }) => [value, label])),
  view_history: "Просмотр истории",
};
const roleChanged = computed(() => Boolean(props.member && role.value !== props.member.role));
const canEditPermissions = computed(() => Boolean(props.member?.canManagePermissionOverrides));
const shouldShowPermissionToggles = computed(
  () => canEditPermissions.value || props.member?.role === "BAR_MANAGER",
);
const availablePermissionOptions = computed(() => {
  const allowedPermissions = new Set(props.member?.availablePermissions ?? []);
  return permissionOptions.filter((permission) => allowedPermissions.has(permission.value));
});
const permissionsChanged = computed(() => {
  const member = props.member;
  if (!member) return false;
  return !samePermissions(getEditablePermissions(member.permissions), permissions.value);
});
const packageChanged = computed(() =>
  Boolean(props.member && hasFullManagementPackage.value !== props.member.hasFullManagementPackage),
);
const responsibilityAreasChanged = computed(() => {
  const member = props.member;
  if (!member) return false;
  return !samePermissions(member.responsibilityAreaIds, responsibilityAreaIds.value);
});
watch(
  () => props.member?.id,
  () => {
    const member = props.member;
    role.value = member?.role ?? "BARTENDER";
    permissions.value = getEditablePermissions(member?.permissions ?? []);
    hasFullManagementPackage.value = Boolean(member?.hasFullManagementPackage);
    responsibilityAreaIds.value = [...(member?.responsibilityAreaIds ?? [])];
    newAreaName.value = "";
    editingAreaId.value = "";
  },
  { immediate: true },
);

watch(
  () => props.member?.role,
  (nextRole) => {
    if (!nextRole || !props.member) return;
    role.value = nextRole;
    hasFullManagementPackage.value = Boolean(props.member.hasFullManagementPackage);
    if (nextRole === "BAR_MANAGER") responsibilityAreaIds.value = [];
  },
);

watch(
  () => props.responsibilityAreas,
  (areas) => {
    const availableIds = new Set(areas.map(({ id }) => id));
    responsibilityAreaIds.value = responsibilityAreaIds.value.filter((id) => availableIds.has(id));
  },
);

watch(role, (nextRole) => {
  const member = props.member;
  if (!member) return;
  permissions.value = nextRole === member.role ? getEditablePermissions(member.permissions) : [];
});

function save(): void {
  if (
    !props.member ||
    (!permissionsChanged.value && !packageChanged.value && !responsibilityAreasChanged.value) ||
    roleChanged.value
  )
    return;
  emit("save", {
    role: role.value,
    permissions: permissions.value,
    responsibilityAreaIds: responsibilityAreaIds.value,
    ...(packageChanged.value ? { hasFullManagementPackage: hasFullManagementPackage.value } : {}),
  });
}

function createArea(): void {
  const name = newAreaName.value.trim();
  if (!name || props.busy) return;
  emit("create-area", name);
  newAreaName.value = "";
}

function startRename(area: VenueResponsibilityArea): void {
  editingAreaId.value = area.id;
  editingAreaName.value = area.name;
}

function renameArea(areaId: string): void {
  const name = editingAreaName.value.trim();
  if (!name || props.busy) return;
  emit("rename-area", areaId, name);
  editingAreaId.value = "";
}

function requestDelete(area: VenueResponsibilityArea): void {
  areaToDelete.value = area;
  deleteAreaDialogVisible.value = true;
}

function deleteArea(): void {
  if (!areaToDelete.value || props.busy) return;
  emit("delete-area", areaToDelete.value.id);
  deleteAreaDialogVisible.value = false;
}

function getEditablePermissions(codes: readonly string[]): PermissionCode[] {
  return permissionOptions
    .filter((permission) => codes.includes(permission.value))
    .map(({ value }) => value);
}

function setPermission(permission: PermissionCode, enabled: boolean | undefined): void {
  if (enabled && !permissions.value.includes(permission)) permissions.value.push(permission);
  if (!enabled) permissions.value = permissions.value.filter((code) => code !== permission);
}

function requestClose(): void {
  if (!props.busy) emit("close");
}

function permissionNames(codes: string[]): string {
  return codes
    .map((code) => permissionLabels[code])
    .filter((label): label is string => Boolean(label))
    .join(", ");
}

function samePermissions(first: readonly string[], second: readonly string[]): boolean {
  return first.length === second.length && first.every((code) => second.includes(code));
}
</script>
