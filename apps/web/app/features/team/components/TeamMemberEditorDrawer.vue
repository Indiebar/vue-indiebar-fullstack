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
        <header class="shrink-0 pt-2">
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
        </header>

        <section v-if="member.availableRoles.length" class="shrink-0 space-y-3">
          <div class="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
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
        </section>

        <AppMessage v-if="error" severity="error" :closable="false" class="shrink-0">{{
          error
        }}</AppMessage>

        <section class="flex min-h-0 flex-1 flex-col gap-3">
          <h3 class="shrink-0 text-sm font-medium">Разрешения сотрудника</h3>
          <div class="min-h-0 flex-1 overflow-y-auto">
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
        </section>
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
          :disabled="busy || roleChanged || (!permissionsChanged && !packageChanged)"
        />
      </div>
    </template>
  </AppDrawer>
</template>

<script setup lang="ts">
import type {
  PermissionCode,
  TeamMember,
  UpdateTeamMemberInput,
  VenueRole,
} from "../composables/useVenueTeam";

const props = defineProps<{
  member: TeamMember | null;
  busy: boolean;
  error: string;
}>();
const emit = defineEmits<{
  close: [];
  "confirm-role": [role: VenueRole];
  save: [input: UpdateTeamMemberInput];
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
watch(
  () => props.member,
  (member) => {
    role.value = member?.role ?? "BARTENDER";
    permissions.value = getEditablePermissions(member?.permissions ?? []);
    hasFullManagementPackage.value = Boolean(member?.hasFullManagementPackage);
  },
  { immediate: true },
);

watch(role, (nextRole) => {
  const member = props.member;
  if (!member) return;
  permissions.value = nextRole === member.role ? getEditablePermissions(member.permissions) : [];
});

function save(): void {
  if (!props.member || (!permissionsChanged.value && !packageChanged.value) || roleChanged.value)
    return;
  emit("save", {
    role: role.value,
    permissions: permissions.value,
    ...(packageChanged.value ? { hasFullManagementPackage: hasFullManagementPackage.value } : {}),
  });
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
