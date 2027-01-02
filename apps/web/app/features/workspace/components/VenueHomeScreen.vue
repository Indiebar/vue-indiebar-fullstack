<template>
  <div v-if="loading" class="mx-auto max-w-5xl pt-8">
    <LoadingIndicator screen />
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
    <template #home-search>
      <WorkspaceProductSearch :workspace="workspace" mode="home" />
    </template>
    <div class="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <section class="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
        <div
          v-if="workspace.role === 'bar_manager' || workspace.role === 'chef_bartender'"
          class="order-6 min-w-0 lg:order-none"
        >
          <ProductCostCalculator :workspace="workspace" />
        </div>
        <div class="order-4 min-w-0 lg:order-none">
          <VenueChecklists
            :company-id="workspace.company.id"
            :venue-id="workspace.venue.id"
            :can-manage="workspace.permissions.includes('manage_checklists')"
            :can-mark="workspace.role === 'bartender' || workspace.role === 'senior_bartender'"
          />
        </div>
        <div class="order-5 min-w-0 lg:order-none">
          <TeamAnnouncements
            :company-id="workspace.company.id"
            :venue-id="workspace.venue.id"
            :can-manage="workspace.permissions.includes('manage_announcements')"
          />
        </div>
      </section>
      <Divider layout="vertical" class="!mx-0 !my-0 !hidden self-stretch lg:!flex" />
      <section class="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-3">
        <div class="order-1 min-w-0 lg:order-none">
          <TodayShiftRoster
            :company-id="workspace.company.id"
            :venue-id="workspace.venue.id"
            :role="workspace.role"
          />
        </div>
        <div class="order-2 min-w-0 lg:order-none">
          <VenueWorkTasks
            :company-id="workspace.company.id"
            :venue-id="workspace.venue.id"
            :can-manage="workspace.permissions.includes('manage_work_tasks')"
          />
        </div>
        <div class="order-3 min-w-0 lg:order-none">
          <MyVenueReminders :company-id="workspace.company.id" :venue-id="workspace.venue.id" />
        </div>
        <div
          v-if="workspace.permissions.includes('view_history')"
          class="order-7 min-w-0 lg:order-none"
        >
          <RecentAuditEvents :company-id="workspace.company.id" :venue-id="workspace.venue.id" />
        </div>
      </section>
    </div>
  </WorkspaceShell>
</template>

<script setup lang="ts">
import { useVenueWorkspace } from "~/features/workspace/composables/useVenueWorkspace";
import WorkspaceShell from "~/features/workspace/components/WorkspaceShell.vue";
import WorkspaceProductSearch from "~/features/products/components/WorkspaceProductSearch.vue";
import TodayShiftRoster from "~/features/workspace/components/TodayShiftRoster.vue";
import VenueWorkTasks from "~/features/workspace/components/VenueWorkTasks.vue";
import RecentAuditEvents from "~/features/workspace/components/RecentAuditEvents.vue";
import TeamAnnouncements from "~/features/workspace/components/TeamAnnouncements.vue";
import VenueChecklists from "~/features/workspace/components/VenueChecklists.vue";
import MyVenueReminders from "~/features/workspace/components/MyVenueReminders.vue";
import ProductCostCalculator from "~/features/products/components/ProductCostCalculator.vue";

defineOptions({ name: "VenueHomeScreen" });

const { currentUser, errorMessage, loading, switchWorkspace, workspace, workplaces } =
  useVenueWorkspace();
</script>
