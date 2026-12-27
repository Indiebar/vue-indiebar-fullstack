import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/vue-query";
import {
  checklistsControllerCreate,
  checklistsControllerDelete,
  checklistsControllerList,
  checklistsControllerReorder,
  checklistsControllerUpdate,
} from "@indiebar/api-client/checklists";
import type { SaveVenueChecklistDto, VenueChecklistDto } from "@indiebar/api-client";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

type ReorderVariables = {
  companyId: string;
  venueId: string;
  checklistIds: string[];
  queryKey: QueryKey;
  previous: VenueChecklistDto[];
};

export function useVenueChecklists(
  companyId: MaybeRefOrGetter<string>,
  venueId: MaybeRefOrGetter<string>,
) {
  const identity = useIdentityFlow();
  const queryClient = useQueryClient();
  const userId = computed(() => identity.currentUser.value?.id ?? "");
  const queryKey = computed(() => [
    "venue-checklists",
    userId.value,
    toValue(companyId),
    toValue(venueId),
  ]);
  const checklistsQuery = useQuery({
    queryKey,
    staleTime: 15_000,
    enabled: computed(() => Boolean(userId.value && toValue(companyId) && toValue(venueId))),
    retry: false,
    queryFn: async ({ signal }): Promise<VenueChecklistDto[]> =>
      requestApi(
        Promise.resolve(
          await checklistsControllerList(
            toValue(companyId),
            toValue(venueId),
            { credentials: "include", signal },
            identity.apiFetch,
          ),
        ),
      ),
  });

  async function invalidate(): Promise<void> {
    await queryClient.invalidateQueries({ queryKey: queryKey.value, exact: true });
  }

  const createMutation = useMutation({
    mutationFn: async (input: SaveVenueChecklistDto) => {
      await identity.refreshCsrf();
      return requestApi(
        Promise.resolve(
          await checklistsControllerCreate(
            toValue(companyId),
            toValue(venueId),
            input,
            { credentials: "include", headers: { "x-csrf-token": identity.csrfToken.value } },
            identity.apiFetch,
          ),
        ),
      );
    },
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, input }: { id: string; input: SaveVenueChecklistDto }) => {
      await identity.refreshCsrf();
      return requestApi(
        Promise.resolve(
          await checklistsControllerUpdate(
            toValue(companyId),
            toValue(venueId),
            id,
            input,
            { credentials: "include", headers: { "x-csrf-token": identity.csrfToken.value } },
            identity.apiFetch,
          ),
        ),
      );
    },
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await identity.refreshCsrf();
      return requestApi(
        Promise.resolve(
          await checklistsControllerDelete(
            toValue(companyId),
            toValue(venueId),
            id,
            { credentials: "include", headers: { "x-csrf-token": identity.csrfToken.value } },
            identity.apiFetch,
          ),
        ),
      );
    },
    onSuccess: invalidate,
  });

  const reorderMutation = useMutation({
    mutationFn: async ({
      companyId: targetCompanyId,
      venueId: targetVenueId,
      checklistIds,
    }: ReorderVariables) => {
      await identity.refreshCsrf();
      return requestApi(
        Promise.resolve(
          await checklistsControllerReorder(
            targetCompanyId,
            targetVenueId,
            { checklistIds },
            { credentials: "include", headers: { "x-csrf-token": identity.csrfToken.value } },
            identity.apiFetch,
          ),
        ),
      );
    },
    onError: (_error, variables) =>
      queryClient.setQueryData(variables.queryKey, variables.previous),
    onSettled: (_data, _error, variables) =>
      queryClient.invalidateQueries({ queryKey: variables.queryKey, exact: true }),
  });

  async function reorderChecklists(checklistIds: string[]): Promise<void> {
    const targetCompanyId = toValue(companyId);
    const targetVenueId = toValue(venueId);
    const targetQueryKey = [...queryKey.value];
    await queryClient.cancelQueries({ queryKey: targetQueryKey, exact: true });
    const previous = queryClient.getQueryData<VenueChecklistDto[]>(targetQueryKey);
    if (!previous || previous.length !== checklistIds.length) return;
    const checklistById = new Map(previous.map((checklist) => [checklist.id, checklist]));
    const reordered = checklistIds.map((id) => checklistById.get(id));
    if (reordered.some((checklist) => !checklist)) return;
    const next = reordered as VenueChecklistDto[];
    if (next.every((checklist, index) => checklist.id === previous[index]?.id)) return;

    queryClient.setQueryData(targetQueryKey, next);
    await reorderMutation.mutateAsync({
      companyId: targetCompanyId,
      venueId: targetVenueId,
      checklistIds,
      queryKey: targetQueryKey,
      previous,
    } satisfies ReorderVariables);
  }

  return {
    checklistsQuery,
    createMutation,
    updateMutation,
    deleteMutation,
    reorderChecklists,
    reorderMutation,
  };
}
