<template>
  <div
    class="landing-home-preview min-w-0 overflow-hidden rounded-lg border border-[var(--p-content-border-color)] bg-[var(--p-content-background)] text-color shadow-sm"
    aria-label="Пример главной страницы рабочего пространства IndieBar"
  >
    <header
      class="border-b border-[var(--p-content-border-color)] bg-[var(--p-content-background)] p-3"
    >
      <div class="flex items-center justify-between gap-3">
        <p
          class="min-w-0 truncate text-xs font-bold uppercase tracking-[0.2em]"
          style="color: var(--p-button-text-primary-color)"
        >
          IndieBar
        </p>
        <div class="flex shrink-0 items-center gap-1" aria-hidden="true">
          <Button
            as="span"
            icon="pi pi-question-circle"
            severity="secondary"
            variant="outlined"
            size="small"
            tabindex="-1"
            class="app-icon-button pointer-events-none"
          />
          <Button
            as="span"
            icon="pi pi-moon"
            severity="secondary"
            variant="outlined"
            size="small"
            tabindex="-1"
            class="app-icon-button pointer-events-none"
          />
          <Button
            as="span"
            label="Иван Волков"
            icon="pi pi-user"
            severity="secondary"
            variant="outlined"
            size="small"
            tabindex="-1"
            class="account-profile-button pointer-events-none"
          />
        </div>
      </div>
      <div class="mt-2 pt-2">
        <FloatLabel variant="on">
          <IconField class="w-full">
            <InputIcon class="pi pi-search" />
            <InputText
              id="landing-home-search"
              readonly
              tabindex="-1"
              class="pointer-events-none w-full"
              size="small"
            />
          </IconField>
          <label for="landing-home-search" class="text-xs">Поиск</label>
        </FloatLabel>
      </div>
    </header>

    <main class="grid gap-2 p-3">
      <section class="min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2">
        <header class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 xl:flex">
          <div class="col-span-1 flex min-w-0 items-center gap-2 xl:contents">
            <i class="pi pi-calendar text-sm text-primary" aria-hidden="true" />
            <h3 class="whitespace-nowrap text-sm font-semibold">Сегодня на смене</h3>
            <span class="ml-auto shrink-0 whitespace-nowrap text-xs text-color-secondary xl:order-3"
              >3 сотрудника</span
            >
          </div>
          <Button
            as="span"
            icon="pi pi-chevron-up"
            severity="secondary"
            variant="text"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="workspace-action-icon-button pointer-events-none shrink-0 xl:order-last"
          />
          <div class="col-span-2 hidden items-center gap-1 xl:contents">
            <span class="whitespace-nowrap text-xs text-color-secondary xl:order-2 xl:text-sm">
              9 декабря 2026 г.
            </span>
          </div>
        </header>
        <ul class="mt-2 divide-y divide-[var(--p-content-border-color)]">
          <li
            v-for="employee in roster"
            :key="employee.name"
            class="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-x-2 py-1.5 text-sm"
          >
            <span class="roster-name-compact min-w-0 truncate">{{ employee.compactName }}</span>
            <span class="roster-name-full min-w-0 truncate">{{ employee.name }}</span>
            <AppTag :value="employee.role" severity="secondary" />
            <AppTag :value="employee.shift" :severity="employee.shiftSeverity" />
            <span class="roster-hours hidden text-right text-xs tabular-nums md:block">{{
              employee.hours
            }}</span>
          </li>
        </ul>
      </section>

      <section class="min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2">
        <header class="flex min-w-0 items-center gap-2">
          <i class="pi pi-calculator text-sm text-primary" aria-hidden="true" />
          <h3 class="min-w-0 flex-1 text-sm font-semibold">Калькулятор себестоимости</h3>
          <Button
            as="span"
            icon="pi pi-chevron-down"
            severity="secondary"
            variant="text"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="workspace-action-icon-button pointer-events-none shrink-0"
          />
        </header>
      </section>

      <section class="min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2">
        <header class="flex min-w-0 items-center gap-2">
          <i class="pi pi-check-square text-sm text-primary" aria-hidden="true" />
          <h3 class="min-w-0 flex-1 truncate text-sm font-semibold">Командные задачи</h3>
          <Button
            as="span"
            label="Создать задачу"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="pointer-events-none"
          />
          <Button
            as="span"
            icon="pi pi-chevron-up"
            severity="secondary"
            variant="text"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="workspace-action-icon-button pointer-events-none shrink-0"
          />
        </header>
        <ul class="mt-2 grid gap-1">
          <li
            v-for="task in tasks"
            :key="task.title"
            class="flex min-w-0 items-center gap-2 rounded-lg border border-[var(--p-content-border-color)] px-2 py-1.5 text-sm"
          >
            <span class="min-w-0 flex-1 truncate">{{ task.title }}</span>
            <span class="size-2 shrink-0 rounded-full" :class="task.indicatorClass" />
            <span class="shrink-0 whitespace-nowrap text-xs text-color-secondary">
              {{ task.deadline }}
            </span>
          </li>
        </ul>
      </section>

      <section class="min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2">
        <header class="flex min-w-0 items-center gap-2">
          <i class="pi pi-list text-sm text-primary" aria-hidden="true" />
          <h3 class="min-w-0 flex-1 text-sm font-semibold">Чек-листы</h3>
          <Button
            as="span"
            label="Создать чек-лист"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="pointer-events-none public-home-create-button"
          />
          <Button
            as="span"
            icon="pi pi-chevron-down"
            severity="secondary"
            variant="text"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="workspace-action-icon-button pointer-events-none shrink-0"
          />
        </header>
      </section>

      <section class="min-w-0 rounded-lg border border-[var(--p-content-border-color)] p-2">
        <header class="flex min-w-0 items-center gap-2">
          <i class="pi pi-megaphone text-sm text-primary" aria-hidden="true" />
          <h3 class="min-w-0 flex-1 truncate text-sm font-semibold">Объявления</h3>
          <Button
            as="span"
            label="Создать объявление"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="pointer-events-none public-home-create-button"
          />
          <Button
            as="span"
            icon="pi pi-chevron-up"
            severity="secondary"
            variant="text"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="workspace-action-icon-button pointer-events-none shrink-0"
          />
        </header>
        <ul class="mt-2 grid gap-2">
          <li
            v-for="announcement in announcements"
            :key="announcement.title"
            class="min-w-0 rounded-lg border border-[var(--p-content-border-color)] px-2 py-1.5"
          >
            <div class="min-w-0">
              <div class="mb-1 flex min-w-0 items-center justify-between gap-2">
                <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                  <p class="break-words text-sm font-semibold">{{ announcement.title }}</p>
                  <AppTag
                    v-if="announcement.eventDate"
                    :value="announcement.eventDate"
                    severity="secondary"
                  />
                  <AppTag
                    v-if="announcement.eventTime"
                    :value="announcement.eventTime"
                    severity="secondary"
                  />
                </div>
                <div class="flex shrink-0 items-center gap-1" aria-hidden="true">
                  <Button
                    as="span"
                    icon="pi pi-external-link"
                    severity="secondary"
                    variant="text"
                    size="small"
                    tabindex="-1"
                    class="workspace-action-icon-button pointer-events-none"
                  />
                  <Button
                    as="span"
                    :label="String(announcement.acknowledgementCount)"
                    icon="pi pi-users"
                    severity="secondary"
                    variant="text"
                    size="small"
                    tabindex="-1"
                    class="pointer-events-none"
                  />
                  <Button
                    as="span"
                    icon="pi pi-pencil"
                    severity="secondary"
                    variant="text"
                    size="small"
                    tabindex="-1"
                    class="pointer-events-none"
                  />
                  <Button
                    as="span"
                    icon="pi pi-trash"
                    severity="danger"
                    variant="text"
                    size="small"
                    tabindex="-1"
                    class="pointer-events-none"
                  />
                </div>
              </div>
              <p class="break-words whitespace-pre-line text-xs text-color-secondary">
                {{ announcement.body }}
              </p>
            </div>
          </li>
        </ul>
      </section>
    </main>
  </div>
</template>

<script setup lang="ts">
import IconField from "primevue/iconfield";
import InputIcon from "primevue/inputicon";

defineOptions({ name: "PublicHomeDemo" });

const roster = [
  {
    name: "Виктор Алексеев",
    compactName: "Виктор А.",
    role: "Старший бармен",
    shift: "День",
    shiftSeverity: "success",
    hours: "12:00–00:00",
  },
  {
    name: "Никита Орлов",
    compactName: "Никита О.",
    role: "Бармен",
    shift: "Утро",
    shiftSeverity: "danger",
    hours: "08:00–20:00",
  },
  {
    name: "Пётр Комаров",
    compactName: "Пётр К.",
    role: "Барбек",
    shift: "Ночь",
    shiftSeverity: "info",
    hours: "18:00–04:00",
  },
] as const;
const tasks = [
  { title: "Принять поставку", deadline: "10.12.2026, 10:00", indicatorClass: "bg-green-500" },
  {
    title: "Проверить сроки годности",
    deadline: "08.12.2026, 18:00",
    indicatorClass: "bg-red-500",
  },
];
const announcements = [
  {
    title: "Собрание",
    eventDate: "1 дек.",
    eventTime: "09:00",
    acknowledgementCount: 2,
    body: "Обсудим проблемы и новые стандарты, расставим приоритеты.",
  },
  {
    title: "Инвентаризация",
    eventDate: "6 дек.",
    eventTime: "09:00",
    acknowledgementCount: 0,
    body: "У кого дневная смена, приходят по графику.",
  },
];
</script>

<style scoped>
.public-home-create-button {
  display: inline-flex;
}

.roster-name-full {
  display: none;
}

@media (max-width: 39.999rem) {
  .public-home-create-button {
    display: none !important;
  }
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
  .roster-hours {
    display: none;
  }
}
</style>
