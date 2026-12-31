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
      <h1 class="text-xl font-semibold tracking-tight">Списания</h1>
    </template>
    <WriteoffsScreen :company-id="workspace.company.id" :venue-id="workspace.venue.id" />
  </WorkspaceShell>
</template>

<script setup lang="ts">
import WorkspaceShell from "~/features/workspace/components/WorkspaceShell.vue";
import WriteoffsScreen from "~/features/writeoffs/components/WriteoffsScreen.vue";
import { useVenueWorkspace } from "~/features/workspace/composables/useVenueWorkspace";

defineOptions({ name: "WriteoffsPage" });

const { currentUser, errorMessage, loading, switchWorkspace, workspace, workplaces } =
  useVenueWorkspace();
</script>
