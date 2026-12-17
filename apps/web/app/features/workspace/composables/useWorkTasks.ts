import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { useMutation, useQuery, useQueryClient } from "@tanstack/vue-query";
import {
  workTasksControllerList,
  workTasksControllerCreate,
  workTasksControllerUpdate,
  workTasksControllerAction,
  workTasksControllerTimeZone,
  workTasksControllerSetTimeZone,
  workTasksControllerCandidates,
} from "@indiebar/api-client/work-tasks";
import type { WorkTaskInputDto, WorkTaskActionDto } from "@indiebar/api-client";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

export function useWorkTasks(
  companyId: MaybeRefOrGetter<string>,
  venueId: MaybeRefOrGetter<string>,
) {
  const identity = useIdentityFlow();
  const client = useQueryClient();
  const key = computed(() => [
    "work-tasks",
    identity.currentUser.value?.id,
    toValue(companyId),
    toValue(venueId),
  ]);
  const enabled = computed(() =>
    Boolean(identity.currentUser.value?.id && toValue(companyId) && toValue(venueId)),
  );
  const ids = () => [toValue(companyId), toValue(venueId)] as const;
  const options = async () => {
    await identity.refreshCsrf();
    return {
      credentials: "include" as const,
      headers: { "x-csrf-token": identity.csrfToken.value },
    };
  };
  const query = useQuery({
    queryKey: key,
    enabled,
    retry: false,
    staleTime: 15000,
    queryFn: () =>
      requestApi(workTasksControllerList(...ids(), { credentials: "include" }, identity.apiFetch)),
  });
  const candidates = useQuery({
    queryKey: computed(() => [...key.value, "candidates"]),
    enabled: false,
    retry: false,
    queryFn: () =>
      requestApi(
        workTasksControllerCandidates(...ids(), { credentials: "include" }, identity.apiFetch),
      ),
  });
  const zone = useQuery({
    queryKey: computed(() => [...key.value, "zone"]),
    enabled,
    retry: false,
    queryFn: () =>
      requestApi(
        workTasksControllerTimeZone(...ids(), { credentials: "include" }, identity.apiFetch),
      ),
  });
  const refresh = () => client.invalidateQueries({ queryKey: key.value });
  const save = useMutation({
    mutationFn: async ({ id, data }: { id?: string; data: WorkTaskInputDto }) => {
      const opts = await options();
      return id
        ? requestApi(workTasksControllerUpdate(...ids(), id, data, opts, identity.apiFetch))
        : requestApi(workTasksControllerCreate(...ids(), data, opts, identity.apiFetch));
    },
    onSuccess: refresh,
  });
  const action = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: WorkTaskActionDto }) =>
      requestApi(workTasksControllerAction(...ids(), id, data, await options(), identity.apiFetch)),
    onSuccess: refresh,
  });
  const setZone = useMutation({
    mutationFn: async (timeZone: string) =>
      requestApi(
        workTasksControllerSetTimeZone(...ids(), { timeZone }, await options(), identity.apiFetch),
      ),
    onSuccess: refresh,
  });
  return { query, candidates, zone, save, action, setZone };
}
