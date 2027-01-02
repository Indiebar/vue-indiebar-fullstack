import { useQuery, useQueryClient } from "@tanstack/vue-query";
import type { AttendanceIntervalDto, ScheduleRosterDto } from "@indiebar/api-client";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

type AttendanceState = {
  membershipId: string;
  timeZone: string;
  openInterval: {
    id: string;
    workDate: string;
    arrivalTime: string;
    departureTime: string | null;
    startedAt: string;
    endedAt: string | null;
  } | null;
};
type StartResult = {
  requiresConfirmation: boolean;
  minutesSincePreviousEnd?: number;
  interval?: AttendanceState["openInterval"];
};

export function useAttendancePunch(companyId: string, venueId: string, enabled: boolean) {
  const identity = useIdentityFlow();
  const queryClient = useQueryClient();
  const queryKey = ["attendance", identity.currentUser.value?.id, companyId, venueId];
  const stateQuery = useQuery({
    queryKey,
    enabled: () => enabled && Boolean(identity.currentUser.value?.id && companyId && venueId),
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async ({ signal }) => {
      const response = await identity.apiFetch(
        `/api/v1/organizations/companies/${companyId}/venues/${venueId}/schedule/attendance/me`,
        { credentials: "include", signal },
      );
      return requestApi<AttendanceState>(
        Promise.resolve({ status: response.status, data: await response.json() }),
      );
    },
  });

  async function mutate<T>(path: string, method: "POST" | "PUT", body?: unknown): Promise<T> {
    await identity.refreshCsrf();
    const response = await identity.apiFetch(
      `/api/v1/organizations/companies/${companyId}/venues/${venueId}/schedule/${path}`,
      {
        method,
        credentials: "include",
        headers: { "content-type": "application/json", "x-csrf-token": identity.csrfToken.value },
        body: JSON.stringify(body ?? {}),
      },
    );
    return requestApi<T>(Promise.resolve({ status: response.status, data: await response.json() }));
  }

  function updateAfterPunch(
    openInterval: AttendanceState["openInterval"],
    nextState: "ARRIVED" | "LEFT",
    workDate: string,
  ) {
    const membershipId = stateQuery.data.value?.membershipId;
    const currentAttendance =
      queryClient.getQueryData<AttendanceState>(queryKey) ?? stateQuery.data.value;
    if (currentAttendance) {
      queryClient.setQueryData<AttendanceState>(queryKey, { ...currentAttendance, openInterval });
    }

    const rosterQueryKey = ["schedule-roster", identity.currentUser.value?.id, companyId, venueId];
    if (membershipId) {
      let updatedRoster = false;
      for (const [cachedQueryKey, roster] of queryClient.getQueriesData<ScheduleRosterDto>({
        queryKey: rosterQueryKey,
      })) {
        if (
          !roster?.days.some(
            (day) =>
              day.date === workDate &&
              day.shifts.some((shift) => shift.membershipId === membershipId),
          )
        ) {
          continue;
        }
        updatedRoster = true;
        queryClient.setQueryData<ScheduleRosterDto>(cachedQueryKey, {
          ...roster,
          days: roster.days.map((day) =>
            day.date === workDate
              ? {
                  ...day,
                  shifts: day.shifts.map((shift) =>
                    shift.membershipId === membershipId
                      ? { ...shift, attendanceState: nextState }
                      : shift,
                  ),
                }
              : day,
          ),
        });
      }
      if (!updatedRoster) void queryClient.invalidateQueries({ queryKey: rosterQueryKey });
    } else {
      void queryClient.invalidateQueries({ queryKey: rosterQueryKey });
    }
    void queryClient.invalidateQueries({ queryKey: ["schedule", companyId, venueId] });
  }

  async function start(confirmSameDayRestart = false): Promise<StartResult> {
    const result = await mutate<StartResult>("attendance/start", "POST", { confirmSameDayRestart });
    if (!result.requiresConfirmation && result.interval)
      updateAfterPunch(result.interval, "ARRIVED", result.interval.workDate);
    return result;
  }

  async function finish(): Promise<AttendanceIntervalDto> {
    const interval = await mutate<AttendanceIntervalDto>("attendance/finish", "POST");
    updateAfterPunch(null, "LEFT", interval.workDate);
    return interval;
  }

  return {
    stateQuery,
    start,
    finish,
  };
}
