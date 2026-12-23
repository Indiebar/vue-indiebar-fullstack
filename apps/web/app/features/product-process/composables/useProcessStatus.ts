import { computed, ref, toValue, watch, type MaybeRefOrGetter } from "vue";
import { stationDifferenceNames, stationFingerprint } from "../utils/station-sync";
import type { ProcessCard } from "../types";
import { useProductProcess } from "./useProductProcess";

export function useProcessStatus(
  visible: MaybeRefOrGetter<boolean>,
  companyId: MaybeRefOrGetter<string>,
  venueId: MaybeRefOrGetter<string>,
  productId: MaybeRefOrGetter<string>,
  rows: MaybeRefOrGetter<Array<{ id: string; name: string; amount: string; unit: string }>>,
  output: MaybeRefOrGetter<{ amount: string; unit: string } | null>,
) {
  const api = useProductProcess();
  const card = ref<ProcessCard | null>(null);
  watch(
    () => [toValue(visible), toValue(companyId), toValue(venueId), toValue(productId)] as const,
    async ([isVisible, company, venue, product], _, onCleanup) => {
      let active = true;
      onCleanup(() => {
        active = false;
      });
      card.value = null;
      if (!isVisible || !company || !venue || !product) return;
      try {
        const result = await api.request(api.path(company, venue, product));
        if (active) card.value = result;
      } catch {
        // Ошибку загрузки самой карты показывает просмотр ТК.
      }
    },
    { immediate: true },
  );
  const differenceNames = computed(() => {
    const draft = card.value?.draft;
    if (!draft) return [];
    const names = stationDifferenceNames(draft, toValue(rows));
    const stationOutput = toValue(output);
    const aligned = { ...draft, output: stationOutput };
    if (
      stationFingerprint(draft, [], stationOutput) !==
      stationFingerprint(aligned, [], stationOutput)
    ) {
      names.push("Итоговый выход");
    }
    return names;
  });
  const stale = computed(() => {
    const draft = card.value?.draft;
    if (!draft) return false;
    const station = toValue(rows);
    const stationOutput = toValue(output);
    const fingerprint = stationFingerprint(draft, station, stationOutput);
    const aligned = {
      ...draft,
      ingredients: station.map((row) => ({ ...row, name: "", netAmount: "", netUnit: "" })),
      output: stationOutput,
    };
    return fingerprint !== stationFingerprint(aligned, station, stationOutput);
  });
  return { stale, differenceNames };
}
