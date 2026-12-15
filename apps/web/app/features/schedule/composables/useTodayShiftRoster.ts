import { computed, onBeforeUnmount, onMounted, ref, toValue, type MaybeRefOrGetter } from "vue";
import { useQuery } from "@tanstack/vue-query";
import { schedulesControllerGetRoster } from "@indiebar/api-client/schedules";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

const shiftNames = { MORNING: "Утро", DAY: "День", EVENING: "Вечер", NIGHT: "Ночь" } as const;
function formatTime(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

export function useTodayShiftRoster(
  companyId: MaybeRefOrGetter<string>,
  venueId: MaybeRefOrGetter<string>,
) {
  const today = ref(startOfDay(new Date()));
  const selectedDate = ref(new Date(today.value));
  const identity = useIdentityFlow();
  const centerDate = computed(() => formatDateKey(today.value));
  const date = computed(() => formatDateKey(selectedDate.value));
  const isToday = computed(() => date.value === formatDateKey(today.value));
  const isYesterday = computed(
    () => date.value === formatDateKey(shiftCalendarDate(today.value, -1)),
  );
  const isTomorrow = computed(
    () => date.value === formatDateKey(shiftCalendarDate(today.value, 1)),
  );
  const title = computed(() => {
    if (isYesterday.value) return "Вчера на смене";
    if (isTomorrow.value) return "Завтра на смене";
    return "Сегодня на смене";
  });
  const canGoPrevious = computed(() => !isYesterday.value);
  const canGoNext = computed(() => !isTomorrow.value);
  const rosterQuery = useQuery({
    queryKey: computed(() => [
      "schedule-roster",
      identity.currentUser.value?.id,
      toValue(companyId),
      toValue(venueId),
      centerDate.value,
    ]),
    enabled: computed(() =>
      Boolean(identity.currentUser.value?.id && toValue(companyId) && toValue(venueId)),
    ),
    retry: false,
    queryFn: async ({ signal }) =>
      requestApi(
        schedulesControllerGetRoster(
          toValue(companyId),
          toValue(venueId),
          { date: centerDate.value },
          { credentials: "include", signal },
          identity.apiFetch,
        ),
      ),
  });
  const shifts = computed(() => {
    return (rosterQuery.data.value?.days.find((day) => day.date === date.value)?.shifts ?? [])
      .map((row) => {
        const endMinute = row.startMinute + row.durationHours * 60;
        return {
          membershipId: row.membershipId,
          fullName: row.fullName,
          roleLabel: row.roleLabel,
          shiftCode: row.shiftCode,
          shiftName: shiftNames[row.shiftCode],
          startMinute: row.startMinute,
          time: `${formatTime(row.startMinute)}–${formatTime(endMinute)}`,
        };
      })
      .sort((a, b) => a.startMinute - b.startMinute);
  });

  function shiftDate(days: number) {
    const nextDate = new Date(selectedDate.value);
    nextDate.setDate(nextDate.getDate() + days);
    const minimumDate = shiftCalendarDate(today.value, -1);
    const maximumDate = shiftCalendarDate(today.value, 1);
    if (nextDate < minimumDate || nextDate > maximumDate) return;
    selectedDate.value = nextDate;
  }

  let midnightTimer: ReturnType<typeof setTimeout> | undefined;

  function scheduleMidnightReset() {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    midnightTimer = setTimeout(() => {
      today.value = startOfDay(new Date());
      selectedDate.value = new Date(today.value);
      scheduleMidnightReset();
    }, nextMidnight.getTime() - now.getTime());
  }

  onMounted(scheduleMidnightReset);
  onBeforeUnmount(() => {
    if (midnightTimer) clearTimeout(midnightTimer);
  });

  return {
    date,
    isToday,
    title,
    canGoPrevious,
    canGoNext,
    monthQuery: rosterQuery,
    nextDay: () => shiftDate(1),
    previousDay: () => shiftDate(-1),
    shifts,
  };
}

function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function shiftCalendarDate(date: Date, days: number): Date {
  const shifted = new Date(date);
  shifted.setDate(shifted.getDate() + days);
  return shifted;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
