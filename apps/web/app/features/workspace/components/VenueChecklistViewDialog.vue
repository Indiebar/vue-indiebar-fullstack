<template>
  <AppDialog
    :visible="visible"
    modal
    :draggable="false"
    :close-button-props="{ severity: 'secondary', text: true, rounded: false }"
    :header="checklist?.title ?? 'Чек-лист'"
    class="dialog-size-md"
    :dismissable-mask="true"
    :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
    @update:visible="handleVisibleUpdate"
  >
    <div v-if="checklist" class="space-y-3">
      <AppMessage v-if="canMark && progressQuery.isError.value" severity="error" :closable="false">
        Не удалось загрузить ваши отметки чек-листа.
      </AppMessage>
      <div v-else class="relative space-y-3">
        <div
          v-if="canMark && progressQuery.isLoading.value"
          class="absolute inset-0 z-10 grid place-items-center"
          aria-live="polite"
        >
          <LoadingIndicator />
        </div>
        <AppMessage v-if="progressSaveError" severity="error" :closable="false">
          {{ progressSaveError }}
        </AppMessage>
        <ol
          class="max-h-[60vh] space-y-2 overflow-y-auto text-sm transition-opacity duration-200"
          :class="canMark && progressQuery.isLoading.value ? 'opacity-0' : 'opacity-100'"
          :aria-hidden="canMark && progressQuery.isLoading.value"
        >
          <li
            v-for="(step, index) in checklist.steps"
            :key="step.id"
            class="grid items-center gap-x-2 break-words"
            :class="
              canMark
                ? 'grid-cols-[1.5rem_1.25rem_minmax(0,1fr)]'
                : 'grid-cols-[1.5rem_minmax(0,1fr)]'
            "
          >
            <span class="text-right text-sm text-color-secondary" aria-hidden="true">
              {{ index + 1 }}.
            </span>
            <Checkbox
              v-if="canMark"
              binary
              size="small"
              class="shrink-0 cursor-pointer"
              :model-value="completedStepIds.has(step.id)"
              :disabled="isResetting || isSaving || progressQuery.isLoading.value"
              :aria-label="`Отметить пункт ${index + 1}: ${step.text}`"
              @update:model-value="setStep(step.id, $event)"
            />
            <span class="min-w-0">{{ step.text }}</span>
          </li>
        </ol>
      </div>
    </div>
    <template #footer>
      <Button
        v-if="canMark"
        label="Сбросить отметки"
        size="small"
        severity="secondary"
        variant="text"
        :loading="isResetting"
        :disabled="isResetting || isSaving || !completedStepIds.size"
        @click="resetProgress"
      />
      <Button
        label="Закрыть"
        size="small"
        :loading="isSaving"
        :disabled="isResetting"
        @click="handleVisibleUpdate(false)"
      />
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import {
  checklistsControllerGetProgress,
  checklistsControllerResetProgress,
  checklistsControllerUpdateProgress,
} from "@indiebar/api-client/checklists";
import type { VenueChecklistDto, VenueChecklistProgressDto } from "@indiebar/api-client";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

const props = defineProps<{
  visible: boolean;
  checklist: VenueChecklistDto | null;
  companyId: string;
  venueId: string;
  canMark: boolean;
}>();
const emit = defineEmits<{ "update:visible": [visible: boolean] }>();
const identity = useIdentityFlow();
const queryClient = useQueryClient();
const userId = computed(() => identity.currentUser.value?.id ?? "");
const checklistId = computed(() => props.checklist?.id ?? "");
const progressKey = computed(() => [
  "venue-checklist-progress",
  userId.value,
  props.companyId,
  props.venueId,
  checklistId.value,
]);
const progressQuery = useQuery({
  queryKey: progressKey,
  staleTime: 15_000,
  enabled: computed(
    () => props.visible && props.canMark && Boolean(userId.value && checklistId.value),
  ),
  retry: false,
  queryFn: async ({ signal }) =>
    requestApi(
      Promise.resolve(
        await checklistsControllerGetProgress(
          props.companyId,
          props.venueId,
          checklistId.value,
          { credentials: "include", signal },
          identity.apiFetch,
        ),
      ),
    ),
});
const localCompletedStepIds = ref<Set<string>>(new Set());
const completedStepIds = computed(() => localCompletedStepIds.value);
const pendingChanges = new Map<string, boolean>();
const progressSaveError = ref("");
const isResetting = ref(false);
const isSaving = ref(false);
let flushPromise: Promise<boolean> | null = null;

watch(
  () => progressQuery.data.value?.completedStepIds,
  (serverStepIds) => {
    if (!serverStepIds) return;
    const next = new Set(serverStepIds);
    for (const [stepId, completed] of pendingChanges) {
      if (completed) next.add(stepId);
      else next.delete(stepId);
    }
    localCompletedStepIds.value = next;
  },
  { immediate: true },
);

function saveResponse(response: VenueChecklistProgressDto): void {
  queryClient.setQueryData(progressKey.value, response);
  const next = new Set(response.completedStepIds);
  for (const [stepId, completed] of pendingChanges) {
    if (completed) next.add(stepId);
    else next.delete(stepId);
  }
  localCompletedStepIds.value = next;
}

async function sendChanges(
  changes: Array<{ stepId: string; completed: boolean }>,
): Promise<boolean> {
  try {
    await identity.refreshCsrf();
    const response = await requestApi(
      Promise.resolve(
        await checklistsControllerUpdateProgress(
          props.companyId,
          props.venueId,
          checklistId.value,
          { changes },
          { credentials: "include", headers: { "x-csrf-token": identity.csrfToken.value } },
          identity.apiFetch,
        ),
      ),
    );
    saveResponse(response);
    progressSaveError.value = "";
    return true;
  } catch (error) {
    for (const change of changes) {
      if (!pendingChanges.has(change.stepId)) pendingChanges.set(change.stepId, change.completed);
    }
    progressSaveError.value =
      error instanceof Error ? error.message : "Не удалось сохранить отметки чек-листа.";
    return false;
  }
}

async function flushProgress(): Promise<boolean> {
  if (flushPromise) {
    const succeeded = await flushPromise;
    if (!succeeded) return false;
    return pendingChanges.size ? flushProgress() : true;
  }
  if (!pendingChanges.size) return true;

  const changes = [...pendingChanges].map(([stepId, completed]) => ({ stepId, completed }));
  pendingChanges.clear();
  isSaving.value = true;
  flushPromise = sendChanges(changes);
  const succeeded = await flushPromise;
  flushPromise = null;
  isSaving.value = false;
  if (!succeeded) return false;
  return pendingChanges.size ? flushProgress() : true;
}

function setStep(stepId: string, completed: boolean): void {
  if (isResetting.value) return;
  const next = new Set(localCompletedStepIds.value);
  if (completed) next.add(stepId);
  else next.delete(stepId);
  localCompletedStepIds.value = next;
  const serverCompleted = progressQuery.data.value?.completedStepIds.includes(stepId) ?? false;
  if (!flushPromise && serverCompleted === completed) pendingChanges.delete(stepId);
  else pendingChanges.set(stepId, completed);
  progressSaveError.value = "";
}

async function resetProgress(): Promise<void> {
  if (isResetting.value) return;
  isResetting.value = true;
  try {
    await identity.refreshCsrf();
    const response = await requestApi(
      Promise.resolve(
        await checklistsControllerResetProgress(
          props.companyId,
          props.venueId,
          checklistId.value,
          { credentials: "include", headers: { "x-csrf-token": identity.csrfToken.value } },
          identity.apiFetch,
        ),
      ),
    );
    pendingChanges.clear();
    saveResponse(response);
    progressSaveError.value = "";
  } catch (error) {
    progressSaveError.value =
      error instanceof Error ? error.message : "Не удалось сбросить отметки чек-листа.";
  } finally {
    isResetting.value = false;
  }
}

async function handleVisibleUpdate(visible: boolean): Promise<void> {
  if (!visible) {
    if (isResetting.value) return;
    if (!(await flushProgress())) return;
  }
  emit("update:visible", visible);
}

onBeforeUnmount(() => {
  if (pendingChanges.size) void flushProgress();
});
</script>
