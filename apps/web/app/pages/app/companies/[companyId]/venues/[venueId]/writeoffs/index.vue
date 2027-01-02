<template>
  <div v-if="loading" class="mx-auto max-w-5xl pt-8">
    <LoadingIndicator />
  </div>
  <div v-else-if="errorMessage" class="mx-auto max-w-5xl pt-8">
    <AppMessage severity="error" :closable="false">{{ errorMessage }}</AppMessage>
  </div>
  <WorkspaceShell
    v-else-if="workspace && currentUser"
    :workspace="workspace"
    :workplaces="workplaces"
    :full-name="currentUser.fullName"
    @switch="switchWorkspace"
  >
    <template #page-title>
      <div class="flex w-full min-w-0 items-center justify-between gap-2">
        <h1 class="text-xl font-semibold tracking-tight">Списания</h1>
        <div class="md:hidden">
          <Button
            label="Создать списание"
            size="small"
            class="shrink-0 whitespace-nowrap"
            @click="writeoffsScreen?.openCreate()"
          />
        </div>
      </div>
    </template>
    <WriteoffsScreen
      ref="writeoffsScreen"
      :company-id="workspace.company.id"
      :venue-id="workspace.venue.id"
      :can-export-pdf="workspace.permissions.includes('export_data')"
    />
  </WorkspaceShell>
</template>

<script setup lang="ts">
import WorkspaceShell from "~/features/workspace/components/WorkspaceShell.vue";
import WriteoffsScreen from "~/features/writeoffs/components/WriteoffsScreen.vue";
import { useVenueWorkspace } from "~/features/workspace/composables/useVenueWorkspace";

defineOptions({ name: "WriteoffsPage" });

const { currentUser, errorMessage, loading, switchWorkspace, workspace, workplaces } =
  useVenueWorkspace();
const writeoffsScreen = ref<InstanceType<typeof WriteoffsScreen> | null>(null);
</script>
