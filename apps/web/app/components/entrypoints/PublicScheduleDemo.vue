<template>
  <div
    class="min-w-0 overflow-hidden rounded-lg border border-[var(--p-content-border-color)] bg-[var(--p-content-background)] text-color shadow-sm"
    aria-label="Пример графика работы команды IndieBar"
  >
    <div class="grid gap-2 p-3">
      <header class="flex flex-nowrap items-center gap-2">
        <div class="flex shrink-0 items-center gap-2">
          <Button
            as="span"
            icon="pi pi-chevron-left"
            severity="secondary"
            variant="outlined"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="pointer-events-none"
          />
          <span class="whitespace-nowrap text-sm">Январь 2027 г.</span>
          <Button
            as="span"
            icon="pi pi-chevron-right"
            severity="secondary"
            variant="outlined"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="pointer-events-none"
          />
        </div>
        <Button
          as="span"
          label="Действия"
          icon="pi pi-chevron-down"
          severity="secondary"
          variant="outlined"
          size="small"
          tabindex="-1"
          aria-hidden="true"
          class="schedule-demo-actions-button pointer-events-none ml-auto shrink-0"
        />
        <div class="schedule-demo-tablet-actions ml-auto items-center gap-1">
          <Button
            v-for="label in ['Настройка смен', 'Шаблоны', 'Заполнить график']"
            :key="label"
            as="span"
            :label="label"
            size="small"
            tabindex="-1"
            aria-hidden="true"
            class="pointer-events-none shrink-0"
          />
        </div>
      </header>

      <div class="schedule-demo-table-viewport min-w-0 overflow-x-auto">
        <table class="schedule-demo-table border-collapse text-center text-sm">
          <thead>
            <tr>
              <th
                class="schedule-demo-employee whitespace-nowrap border border-[var(--p-content-border-color)] bg-[var(--p-content-background)] px-2 py-1 text-left font-semibold"
              >
                Сотрудник
              </th>
              <th
                class="schedule-demo-role whitespace-nowrap border border-[var(--p-content-border-color)] bg-[var(--p-content-background)] px-2 py-1 text-center font-semibold"
              >
                Должность
              </th>
              <th
                v-for="(day, index) in days"
                :key="day.date"
                class="schedule-demo-day border border-[var(--p-content-border-color)] px-0 py-1 text-sm font-normal"
                :class="{
                  'bg-[var(--p-highlight-background)]': day.weekend,
                  'schedule-demo-extra-day': index >= 18,
                }"
                :style="day.current ? currentDayStyle : undefined"
              >
                <div class="flex flex-col items-center justify-center leading-tight">
                  <span>{{ day.date }}</span>
                  <span class="text-sm text-color-secondary">{{ day.weekday }}</span>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="employee in employees" :key="employee.name">
              <th
                class="schedule-demo-employee whitespace-nowrap border border-[var(--p-content-border-color)] bg-[var(--p-content-background)] px-2 py-1 text-left font-normal"
              >
                <span class="schedule-demo-name-full">{{ employee.name }}</span>
                <span class="schedule-demo-name-compact">{{
                  compactEmployeeName(employee.name)
                }}</span>
              </th>
              <td
                class="schedule-demo-role whitespace-nowrap border border-[var(--p-content-border-color)] bg-[var(--p-content-background)] px-1 py-1"
              >
                <Tag :value="employee.role" severity="secondary" :pt="compactTagPt" />
              </td>
              <td
                v-for="(shift, index) in employee.shifts"
                :key="`${employee.name}-${index}`"
                class="schedule-demo-day schedule-demo-day-cell relative h-[34px] w-[34px] border border-[var(--p-content-border-color)] p-0"
                :class="{ 'schedule-demo-extra-day': index >= 18 }"
              >
                <span
                  v-if="employee.name === 'Виктор Алексеев' && index === 2"
                  class="schedule-demo-comment-indicator"
                  aria-hidden="true"
                />
                <span
                  v-if="employee.name === 'Виктор Алексеев' && index === 2"
                  class="schedule-demo-comment-tooltip"
                  aria-hidden="true"
                >
                  Оставлен комментарий
                </span>
                <span
                  class="schedule-demo-day-value flex h-[33px] min-h-[33px] w-full shrink-0 items-center justify-center p-0 text-center text-xs font-normal leading-none"
                  :class="
                    days[index]?.weekend && !shift ? 'bg-[var(--p-highlight-background)]' : ''
                  "
                  :style="shiftStyle(shift)"
                  >{{ shift }}</span
                >
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: "PublicScheduleDemo" });

type ShiftCode = "У" | "Д" | "В" | "Н" | "";

const days = [
  { date: 11, weekday: "пн", weekend: false, current: true },
  { date: 12, weekday: "вт", weekend: false, current: false },
  { date: 13, weekday: "ср", weekend: false, current: false },
  { date: 14, weekday: "чт", weekend: false, current: false },
  { date: 15, weekday: "пт", weekend: false, current: false },
  { date: 16, weekday: "сб", weekend: true, current: false },
  { date: 17, weekday: "вс", weekend: true, current: false },
  { date: 18, weekday: "пн", weekend: false, current: false },
  { date: 19, weekday: "вт", weekend: false, current: false },
  { date: 20, weekday: "ср", weekend: false, current: false },
  { date: 21, weekday: "чт", weekend: false, current: false },
  { date: 22, weekday: "пт", weekend: false, current: false },
  { date: 23, weekday: "сб", weekend: true, current: false },
  { date: 24, weekday: "вс", weekend: true, current: false },
  { date: 25, weekday: "пн", weekend: false, current: false },
  { date: 26, weekday: "вт", weekend: false, current: false },
  { date: 27, weekday: "ср", weekend: false, current: false },
  { date: 28, weekday: "чт", weekend: false, current: false },
  { date: 29, weekday: "пт", weekend: false, current: false },
  { date: 30, weekday: "сб", weekend: true, current: false },
  { date: 31, weekday: "вс", weekend: true, current: false },
];

const compactTagPt = {
  root: { style: { fontSize: "0.75rem", padding: "0.125rem 0.25rem" } },
  label: { style: { fontWeight: "400" } },
};

function repeatShifts(pattern: ShiftCode[]): ShiftCode[] {
  return days.map((_, index) => pattern[index % pattern.length] ?? "");
}

const employees: { name: string; role: string; shifts: ShiftCode[] }[] = [
  {
    name: "Иван Волков",
    role: "Бар-менеджер",
    shifts: repeatShifts(["Д", "Д", "", ""]),
  },
  {
    name: "Виктор Алексеев",
    role: "Старший бармен",
    shifts: repeatShifts(["Д", "В", "Н", "", "", ""]),
  },
  {
    name: "Валерия Новикова",
    role: "Старший бармен",
    shifts: repeatShifts(["", "", "", "Д", "В", "Н"]),
  },
  {
    name: "Никита Орлов",
    role: "Бармен",
    shifts: repeatShifts(["У", "У", "", ""]),
  },
  {
    name: "Михаил Громов",
    role: "Бармен",
    shifts: repeatShifts(["Д", "Д", "", ""]),
  },
  {
    name: "Алина Егорова",
    role: "Бармен",
    shifts: repeatShifts(["", "", "У", "У"]),
  },
  {
    name: "Роман Беляев",
    role: "Бармен",
    shifts: repeatShifts(["", "", "Д", "Д"]),
  },
  {
    name: "Дарья Ковалёва",
    role: "Бармен",
    shifts: repeatShifts(["В", "В", "", ""]),
  },
  {
    name: "Пётр Комаров",
    role: "Барбек",
    shifts: repeatShifts(["У", "В", "В", "", ""]),
  },
  {
    name: "Егор Сафонов",
    role: "Барбек",
    shifts: repeatShifts(["", "", "У", "В", "В"]),
  },
  {
    name: "Ксения Волкова",
    role: "Стажёр",
    shifts: repeatShifts(["", "Д", "Д", "", "У", "У"]),
  },
  {
    name: "Анна Морозова",
    role: "Стажёр",
    shifts: repeatShifts(["У", "У", "", "Д", "Д", ""]),
  },
];

const shiftColors: Record<Exclude<ShiftCode, "">, string> = {
  У: "yellow",
  Д: "green",
  В: "orange",
  Н: "blue",
};

const currentDayStyle = {
  backgroundColor: "var(--p-primary-color)",
  color: "var(--p-primary-contrast-color)",
};

function shiftStyle(code: ShiftCode): Record<string, string> | undefined {
  const color = code ? shiftColors[code] : undefined;

  return color
    ? {
        backgroundColor: `color-mix(in srgb, var(--schedule-palette-${color}-300) 70%, var(--p-content-background))`,
        color: "var(--p-text-color)",
      }
    : undefined;
}

function compactEmployeeName(fullName: string): string {
  const nameParts = fullName.trim().split(/\s+/);
  if (nameParts.length < 2) return fullName;

  const surname = nameParts.pop()!;
  const initial = surname[0];
  return initial ? `${nameParts.join(" ")} ${initial.toLocaleUpperCase("ru-RU")}.` : fullName;
}
</script>

<style scoped>
.schedule-demo-name-full {
  display: none;
}

.schedule-demo-name-compact {
  display: inline;
}

.schedule-demo-tablet-actions {
  display: none;
}

.schedule-demo-extra-day {
  display: none;
}

@media (orientation: landscape) and (min-width: 64rem) and (max-width: 79.999rem) {
  .schedule-demo-table-viewport {
    overflow: clip;
  }
}

@media (min-width: 80rem) {
  .schedule-demo-extra-day {
    display: table-cell;
  }

  .schedule-demo-name-full {
    display: inline;
  }

  .schedule-demo-name-compact {
    display: none;
  }
}

.schedule-demo-table {
  table-layout: auto;
  width: max-content;
}

.schedule-demo-employee {
  width: 1%;
}

.schedule-demo-role {
  width: 1%;
}

.schedule-demo-day {
  width: 34px;
  min-width: 34px;
  max-width: 34px;
}

.schedule-demo-day-value {
  box-sizing: border-box;
}

.schedule-demo-comment-indicator,
.schedule-demo-comment-tooltip {
  display: none;
}

.schedule-demo-comment-indicator {
  position: absolute;
  z-index: 1;
  top: 0;
  right: 0;
  inset-inline-end: 0;
  width: 8px;
  height: 8px;
  border-top: 8px solid var(--p-primary-color);
  border-left: 8px solid transparent;
}

.schedule-demo-comment-tooltip {
  position: absolute;
  z-index: 2;
  bottom: calc(100% + 0.25rem);
  left: 50%;
  padding: 0.25rem 0.5rem;
  border-radius: var(--p-tooltip-border-radius);
  background: var(--p-tooltip-background);
  box-shadow: var(--p-tooltip-shadow);
  color: var(--p-tooltip-color);
  font-size: 0.75rem;
  line-height: 1rem;
  white-space: nowrap;
  transform: translateX(-50%);
}

.schedule-demo-comment-tooltip::after {
  position: absolute;
  top: 100%;
  left: 50%;
  border-top: 0.25rem solid var(--p-tooltip-background);
  border-right: 0.25rem solid transparent;
  border-left: 0.25rem solid transparent;
  content: "";
  transform: translateX(-50%);
}

@media (min-width: 40rem) {
  .schedule-demo-actions-button {
    display: none;
  }

  .schedule-demo-tablet-actions {
    display: flex;
  }
}

@media (min-width: 40rem) {
  .schedule-demo-comment-indicator {
    display: block;
  }

  .schedule-demo-comment-tooltip {
    display: block;
  }
}
</style>
