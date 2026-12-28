import {
  computed,
  onBeforeUnmount,
  onMounted,
  ref,
  toValue,
  watch,
  type MaybeRefOrGetter,
} from "vue";
import { useQuery } from "@tanstack/vue-query";
import { schedulesControllerGetRoster } from "@indiebar/api-client/schedules";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

const shiftNames = { MORNING: "Утро", DAY: "День", EVENING: "Вечер", NIGHT: "Ночь" } as const;
const attendanceSeverities = {
  UPCOMING: "warn",
  MISSED: "danger",
  ARRIVED: "success",
  LEFT: "info",
} as const;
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
  const venueTimeZone = ref<string | null>(null);
  let midnightTimer: ReturnType<typeof setTimeout> | undefined;
  const identity = useIdentityFlow();
  const currentVenueToday = computed(() =>
    venueTimeZone.value
      ? startOfVenueDay(venueDateKey(new Date(), venueTimeZone.value))
      : today.value,
  );
  const centerDate = computed(() => formatDateKey(currentVenueToday.value));
  const date = computed(() => formatDateKey(selectedDate.value));
  const isToday = computed(() => date.value === formatDateKey(currentVenueToday.value));
  const isYesterday = computed(
    () => date.value === formatDateKey(shiftCalendarDate(currentVenueToday.value, -1)),
  );
  const isTomorrow = computed(
    () => date.value === formatDateKey(shiftCalendarDate(currentVenueToday.value, 1)),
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
  watch(
    () => rosterQuery.data.value?.timeZone,
    (timeZone) => {
      if (!timeZone) return;
      venueTimeZone.value = timeZone;
      today.value = startOfVenueDay(venueDateKey(new Date(), timeZone));
      selectedDate.value = new Date(today.value);
      if (midnightTimer) clearTimeout(midnightTimer);
      scheduleMidnightReset();
    },
    { immediate: true },
  );
  const shifts = computed(() => {
    return (rosterQuery.data.value?.days.find((day) => day.date === date.value)?.shifts ?? [])
      .map((row) => {
        const endMinute = row.startMinute + row.durationHours * 60;
        return {
          membershipId: row.membershipId,
          fullName: row.fullName,
          roleLabel: row.roleLabel,
          shiftCode: row.shiftCode,
          shiftName: row.unscheduled
            ? "Вне графика"
            : shiftNames[row.shiftCode as keyof typeof shiftNames],
          attendanceState: row.attendanceState,
          unscheduled: row.unscheduled ?? false,
          attendanceSeverity: attendanceSeverities[row.attendanceState],
          startMinute: row.startMinute,
          time: row.unscheduled ? "" : `${formatTime(row.startMinute)}–${formatTime(endMinute)}`,
        };
      })
      .sort((a, b) => a.startMinute - b.startMinute);
  });

  function shiftDate(days: number) {
    const nextDate = new Date(selectedDate.value);
    nextDate.setDate(nextDate.getDate() + days);
    const minimumDate = shiftCalendarDate(currentVenueToday.value, -1);
    const maximumDate = shiftCalendarDate(currentVenueToday.value, 1);
    if (nextDate < minimumDate || nextDate > maximumDate) return;
    selectedDate.value = nextDate;
  }

  function scheduleMidnightReset() {
    const now = new Date();
    const nextMidnight = venueTimeZone.value
      ? venueMidnight(venueTimeZone.value)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    midnightTimer = setTimeout(() => {
      today.value = venueTimeZone.value
        ? startOfVenueDay(venueDateKey(new Date(), venueTimeZone.value))
        : startOfDay(new Date());
      selectedDate.value = new Date(today.value);
      scheduleMidnightReset();
    }, nextMidnight.getTime() - now.getTime());
  }

  onMounted(() => {
    if (midnightTimer) clearTimeout(midnightTimer);
    scheduleMidnightReset();
  });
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

function venueDateKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function startOfVenueDay(date: string): Date {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function venueMidnight(timeZone: string): Date {
  const [year = 0, month = 1, day = 1] = venueDateKey(new Date(), timeZone).split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const date = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
  const target = Date.parse(`${date}T00:00:00Z`);
  let instant = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(instant));
    const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "00";
    const localAsUtc = Date.UTC(
      Number(part("year")),
      Number(part("month")) - 1,
      Number(part("day")),
      Number(part("hour")),
      Number(part("minute")),
      Number(part("second")),
    );
    const difference = target - localAsUtc;
    if (!difference) break;
    instant += difference;
  }
  return new Date(instant);
}
