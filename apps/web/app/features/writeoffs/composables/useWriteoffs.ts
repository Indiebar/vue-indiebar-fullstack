import { computed, toValue, type MaybeRefOrGetter } from "vue";
import { useQuery, useQueryClient } from "@tanstack/vue-query";
import type {
  CreateWriteoffsHttpDto,
  WriteoffOptionsHttpDto,
  WriteoffPageHttpDto,
  WriteoffProductSearchHttpDto,
  WriteoffResponseHttpDto,
  UpdateWriteoffHttpDto,
  WriteoffsControllerListParams,
} from "@indiebar/api-client";
import {
  writeoffsControllerCreate,
  writeoffsControllerExportPdf,
  writeoffsControllerList,
  writeoffsControllerOptions,
  writeoffsControllerRemove,
  writeoffsControllerSearch,
  writeoffsControllerUpdate,
} from "@indiebar/api-client/writeoffs";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { requestApi } from "~/utils/api-response";

export function useWriteoffs(
  companyId: MaybeRefOrGetter<string>,
  venueId: MaybeRefOrGetter<string>,
  params: MaybeRefOrGetter<WriteoffsControllerListParams>,
) {
  const identity = useIdentityFlow();
  const queryClient = useQueryClient();
  const company = computed(() => toValue(companyId));
  const venue = computed(() => toValue(venueId));
  const filters = computed(() => toValue(params));
  const optionsQuery = useQuery({
    queryKey: computed(() => ["writeoffs-options", company.value, venue.value]),
    enabled: computed(() => Boolean(company.value && venue.value)),
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await writeoffsControllerOptions(
        company.value,
        venue.value,
        { credentials: "include", signal },
        identity.apiFetch,
      );
      return requestApi<WriteoffOptionsHttpDto>(Promise.resolve(response));
    },
  });
  const listQuery = useQuery({
    queryKey: computed(() => ["writeoffs", company.value, venue.value, filters.value]),
    enabled: computed(() =>
      Boolean(
        company.value && venue.value && filters.value.year >= 2000 && optionsQuery.isSuccess.value,
      ),
    ),
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await writeoffsControllerList(
        company.value,
        venue.value,
        filters.value,
        { credentials: "include", signal },
        identity.apiFetch,
      );
      return requestApi<WriteoffPageHttpDto>(Promise.resolve(response));
    },
  });

  async function searchProducts(query: string, signal?: AbortSignal) {
    const response = await writeoffsControllerSearch(
      company.value,
      venue.value,
      { query },
      { credentials: "include", signal },
      identity.apiFetch,
    );
    return requestApi<WriteoffProductSearchHttpDto[]>(Promise.resolve(response));
  }

  async function createRows(input: CreateWriteoffsHttpDto) {
    await identity.refreshCsrf();
    const response = await writeoffsControllerCreate(
      company.value,
      venue.value,
      input,
      {
        credentials: "include",
        headers: { "x-csrf-token": identity.csrfToken.value },
      },
      identity.apiFetch,
    );
    const created = await requestApi<WriteoffResponseHttpDto[]>(Promise.resolve(response));
    await invalidate();
    return created;
  }

  async function updateRow(id: string, input: UpdateWriteoffHttpDto) {
    await identity.refreshCsrf();
    const response = await writeoffsControllerUpdate(
      company.value,
      venue.value,
      id,
      input,
      {
        credentials: "include",
        headers: { "x-csrf-token": identity.csrfToken.value },
      },
      identity.apiFetch,
    );
    const updated = await requestApi<WriteoffResponseHttpDto>(Promise.resolve(response));
    await invalidate();
    return updated;
  }

  async function deleteRow(id: string) {
    await identity.refreshCsrf();
    const response = await writeoffsControllerRemove(
      company.value,
      venue.value,
      id,
      {
        credentials: "include",
        headers: { "x-csrf-token": identity.csrfToken.value },
      },
      identity.apiFetch,
    );
    await requestApi(Promise.resolve(response));
    await invalidate();
  }

  async function downloadPdf(from: string, to: string) {
    const response = await writeoffsControllerExportPdf(
      company.value,
      venue.value,
      { from, to },
      { credentials: "include" },
      identity.apiFetch,
    );
    return requestApi<Blob>(Promise.resolve(response));
  }

  async function invalidate() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["writeoffs", company.value, venue.value] }),
      queryClient.invalidateQueries({
        queryKey: ["writeoffs-options", company.value, venue.value],
      }),
    ]);
  }

  return { optionsQuery, listQuery, searchProducts, createRows, updateRow, deleteRow, downloadPdf };
}
