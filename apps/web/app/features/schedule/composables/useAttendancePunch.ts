import { useQuery, useQueryClient } from "@tanstack/vue-query";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

type AttendanceState = {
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
    const result = requestApi<T>(
      Promise.resolve({ status: response.status, data: await response.json() }),
    );
    await Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({
        queryKey: ["schedule-roster", identity.currentUser.value?.id, companyId, venueId],
      }),
      queryClient.invalidateQueries({ queryKey: ["schedule", companyId, venueId] }),
    ]);
    return result;
  }

  return {
    stateQuery,
    start: (confirmSameDayRestart = false) =>
      mutate<StartResult>("attendance/start", "POST", { confirmSameDayRestart }),
    finish: () => mutate<AttendanceState["openInterval"]>("attendance/finish", "POST"),
  };
}
