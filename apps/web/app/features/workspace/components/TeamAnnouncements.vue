<template>
  <section
    class="w-full min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2"
    aria-labelledby="team-announcements-title"
  >
    <header class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <i class="pi pi-megaphone text-sm text-primary" aria-hidden="true" />
        <h2 id="team-announcements-title" class="text-sm font-semibold">Объявления</h2>
      </div>
      <div class="flex shrink-0 items-center gap-1">
        <Button
          v-if="canManage"
          label="Новое объявление"
          size="small"
          :disabled="isMutating"
          @click="openCreateDialog"
        />
        <Button
          :icon="collapsed ? 'pi pi-chevron-down' : 'pi pi-chevron-up'"
          :aria-label="collapsed ? 'Развернуть объявления' : 'Свернуть объявления'"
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
      <div v-if="!collapsed" class="dashboard-collapse">
        <div class="space-y-2">
          <AppMessage v-if="mutationError" severity="error" :closable="false">
            {{ mutationError }}
          </AppMessage>
          <AppMessage v-if="announcementsQuery.isError.value" severity="error" :closable="false">
            Не удалось загрузить объявления. Перезагрузите страницу. Если ошибка повторится,
            обратитесь в техподдержку.
          </AppMessage>
          <LoadingIndicator v-else-if="announcementsQuery.isLoading.value" />
          <p
            v-else-if="!announcements.length"
            class="text-xs text-color-secondary"
            aria-live="polite"
          >
            Пока объявлений нет.
          </p>
          <ul
            v-else
            :class="[
              'space-y-2',
              announcements.length > 10 && 'dashboard-list-scroll--announcements',
            ]"
            aria-label="Объявления заведения"
          >
            <li
              v-for="announcement in announcements"
              :key="announcement.id"
              class="flex min-w-0 items-center gap-2 rounded-lg border border-[var(--p-content-border-color)] px-2 py-1.5"
            >
              <div class="min-w-0 flex-1">
                <div class="mb-1 flex min-w-0 items-center justify-between gap-2">
                  <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <p class="break-words text-sm font-semibold">{{ announcement.title }}</p>
                    <template v-if="announcement.eventDate">
                      <AppTag
                        :value="formatEventDate(announcement.eventDate)"
                        severity="secondary"
                      />
                    </template>
                    <template v-if="announcement.eventTime">
                      <AppTag :value="announcement.eventTime" severity="secondary" />
                    </template>
                    <Button
                      v-if="announcement.externalUrl"
                      v-tooltip.top="{ value: 'Открыть ссылку', class: 'app-tooltip' }"
                      as="a"
                      icon="pi pi-external-link"
                      severity="secondary"
                      variant="text"
                      size="small"
                      class="workspace-action-icon-button"
                      aria-label="Открыть внешнюю ссылку в новой вкладке"
                      :href="announcement.externalUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  </div>
                  <div class="flex shrink-0 items-center gap-1">
                    <Button
                      v-if="canManage"
                      v-tooltip.top="{
                        value: acknowledgementTooltipText(announcement),
                        class: 'app-tooltip announcement-acknowledgements-tooltip',
                        showDelay: 250,
                      }"
                      :label="String(announcement.acknowledgementCount ?? 0)"
                      icon="pi pi-users"
                      severity="secondary"
                      variant="text"
                      size="small"
                      :aria-label="`Ознакомились с объявлением: ${announcement.acknowledgementCount ?? 0}`"
                      @pointerenter="selectAcknowledgementAnnouncement(announcement)"
                      @focus="selectAcknowledgementAnnouncement(announcement)"
                    />
                    <Button
                      v-if="!announcement.isAuthor"
                      v-tooltip.top="{
                        value: announcement.isAcknowledged
                          ? 'Ознакомление подтверждено'
                          : 'Подтвердить ознакомление с объявлением',
                        class: 'app-tooltip',
                      }"
                      :icon="announcement.isAcknowledged ? 'pi pi-check-circle' : 'pi pi-check'"
                      :severity="announcement.isAcknowledged ? 'secondary' : 'danger'"
                      variant="text"
                      size="small"
                      :aria-label="
                        announcement.isAcknowledged
                          ? 'Ознакомление подтверждено'
                          : 'Подтвердить ознакомление с объявлением'
                      "
                      :disabled="
                        announcement.isAcknowledged || pendingAcknowledgementId === announcement.id
                      "
                      :loading="pendingAcknowledgementId === announcement.id"
                      @click="acknowledge(announcement)"
                    />
                    <template v-if="canManage">
                      <Button
                        icon="pi pi-pencil"
                        severity="secondary"
                        variant="text"
                        size="small"
                        aria-label="Редактировать объявление"
                        :disabled="isMutating"
                        @click="openEditDialog(announcement)"
                      />
                      <Button
                        icon="pi pi-trash"
                        severity="danger"
                        variant="text"
                        size="small"
                        aria-label="Удалить объявление"
                        :disabled="isMutating"
                        @click="openDeleteDialog(announcement)"
                      />
                    </template>
                  </div>
                </div>
                <AnnouncementBody :body="announcement.body" />
              </div>
            </li>
          </ul>
        </div>
      </div>
    </Transition>

    <TeamAnnouncementDialog
      v-if="dialogMounted"
      v-model:visible="dialogVisible"
      :announcement="selectedAnnouncement"
      :busy="isSaving"
      :error-message="mutationError"
      @submit="saveAnnouncement"
    />

    <AppDialog
      v-if="deleteDialogMounted"
      :visible="deleteDialogVisible"
      modal
      :draggable="false"
      :dismissable-mask="!deleteMutation.isPending.value"
      :close-on-escape="!deleteMutation.isPending.value"
      :close-button-props="{
        disabled: deleteMutation.isPending.value,
        severity: 'secondary',
        text: true,
        rounded: false,
      }"
      header="Удалить объявление?"
      class="dialog-size-sm"
      :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
      @update:visible="deleteDialogVisible = $event"
    >
      <p class="text-sm">
        Объявление «{{ selectedForDeletion?.title }}» будет удалено для всех сотрудников заведения.
      </p>
      <template #footer>
        <Button
          label="Отмена"
          size="small"
          severity="secondary"
          variant="text"
          :disabled="deleteMutation.isPending.value"
          @click="deleteDialogVisible = false"
        />
        <Button
          label="Удалить"
          size="small"
          severity="danger"
          :loading="deleteMutation.isPending.value"
          :disabled="!selectedForDeletion || deleteMutation.isPending.value"
          @click="deleteAnnouncement"
        />
      </template>
    </AppDialog>
  </section>
</template>

<script setup lang="ts">
import { defineAsyncComponent, computed, ref, watch } from "vue";
import type { SaveVenueAnnouncementDto, VenueAnnouncementDto } from "@indiebar/api-client";
import { useVenueAnnouncements } from "~/features/workspace/composables/useVenueAnnouncements";

import AnnouncementBody from "./AnnouncementBody.vue";

const props = defineProps<{ companyId: string; venueId: string; canManage: boolean }>();
const {
  announcementsQuery,
  createMutation,
  updateMutation,
  deleteMutation,
  acknowledgeMutation,
  useAcknowledgements,
} = useVenueAnnouncements(
  () => props.companyId,
  () => props.venueId,
);
const announcements = computed(() => announcementsQuery.data.value ?? []);
const collapsed = ref(false);
const dialogVisible = ref(false);
const dialogMounted = ref(false);
watch(dialogVisible, (visible) => {
  if (visible) dialogMounted.value = true;
});
const deleteDialogVisible = ref(false);
const deleteDialogMounted = ref(false);
const selectedAnnouncement = ref<VenueAnnouncementDto | null>(null);
const selectedForDeletion = ref<VenueAnnouncementDto | null>(null);
const selectedAcknowledgementId = ref("");
const pendingAcknowledgementId = ref<string | null>(null);
const acknowledgementsQuery = useAcknowledgements(() => selectedAcknowledgementId.value);
const acknowledgedNames = computed(
  () => acknowledgementsQuery.data.value?.map(({ fullName }) => fullName) ?? [],
);
const mutationError = ref("");
const isSaving = computed(() => createMutation.isPending.value || updateMutation.isPending.value);
const isMutating = computed(() => isSaving.value || deleteMutation.isPending.value);

function openCreateDialog(): void {
  mutationError.value = "";
  selectedAnnouncement.value = null;
  dialogVisible.value = true;
}

function openEditDialog(announcement: VenueAnnouncementDto): void {
  mutationError.value = "";
  selectedAnnouncement.value = announcement;
  dialogVisible.value = true;
}

function openDeleteDialog(announcement: VenueAnnouncementDto): void {
  deleteDialogMounted.value = true;
  mutationError.value = "";
  selectedForDeletion.value = announcement;
  deleteDialogVisible.value = true;
}

function selectAcknowledgementAnnouncement(announcement: VenueAnnouncementDto): void {
  if ((announcement.acknowledgementCount ?? 0) > 0)
    selectedAcknowledgementId.value = announcement.id;
}

function acknowledgementTooltipText(announcement: VenueAnnouncementDto): string {
  if ((announcement.acknowledgementCount ?? 0) === 0) return "Никем не прочитано";
  if (selectedAcknowledgementId.value !== announcement.id) return "Наведите, чтобы увидеть список.";
  if (acknowledgementsQuery.isLoading.value) return "Загружаем список ознакомившихся…";
  if (acknowledgementsQuery.isError.value) return "Не удалось загрузить список ознакомившихся.";
  if (acknowledgedNames.value.length) return acknowledgedNames.value.join("\n");
  return "Список подтвердивших пока недоступен.";
}

async function acknowledge(announcement: VenueAnnouncementDto): Promise<void> {
  if (announcement.isAuthor || announcement.isAcknowledged || pendingAcknowledgementId.value)
    return;
  mutationError.value = "";
  pendingAcknowledgementId.value = announcement.id;
  try {
    await acknowledgeMutation.mutateAsync(announcement.id);
  } catch (error) {
    mutationError.value =
      error instanceof Error ? error.message : "Не удалось подтвердить ознакомление с объявлением.";
  } finally {
    pendingAcknowledgementId.value = null;
  }
}

async function saveAnnouncement(input: SaveVenueAnnouncementDto): Promise<void> {
  mutationError.value = "";
  try {
    if (selectedAnnouncement.value) {
      await updateMutation.mutateAsync({ id: selectedAnnouncement.value.id, input });
    } else {
      await createMutation.mutateAsync(input);
    }
    dialogVisible.value = false;
    selectedAnnouncement.value = null;
  } catch (error) {
    mutationError.value =
      error instanceof Error ? error.message : "Не удалось сохранить объявление.";
  }
}

async function deleteAnnouncement(): Promise<void> {
  const target = selectedForDeletion.value;
  if (!target || deleteMutation.isPending.value) return;

  mutationError.value = "";
  try {
    await deleteMutation.mutateAsync(target.id);
    deleteDialogVisible.value = false;
    selectedForDeletion.value = null;
  } catch (error) {
    mutationError.value = error instanceof Error ? error.message : "Не удалось удалить объявление.";
  }
}

function formatEventDate(value: string): string {
  const [year = NaN, month = NaN, day = NaN] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" }).format(
    new Date(year, month - 1, day),
  );
}
const TeamAnnouncementDialog = defineAsyncComponent(() => import("./TeamAnnouncementDialog.vue"));
</script>

<style scoped>
:global(.announcement-acknowledgements-tooltip .p-tooltip-text) {
  max-width: 20rem;
  text-align: left;
  white-space: pre-line;
}
</style>
