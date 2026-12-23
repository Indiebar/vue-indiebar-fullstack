import { ref, toValue, type MaybeRefOrGetter } from "vue";
import { useProductProcess } from "./useProductProcess";
import type { ProcessCard, ProcessDraft } from "../types";

export function useProcessForm(
  companyId: MaybeRefOrGetter<string>,
  venueId: MaybeRefOrGetter<string>,
  productId: MaybeRefOrGetter<string | undefined>,
  serviceSessionId: MaybeRefOrGetter<string | undefined>,
) {
  const api = useProductProcess();
  const processMode = ref(false);
  const processApplied = ref(false);
  const processError = ref("");
  const processLoading = ref(false);
  const processReady = ref(false);
  const processDraft = ref<ProcessDraft>({ operations: [], output: null });
  const workingDraft = ref<ProcessDraft>({ operations: [], output: null });
  const loaded = ref(false);
  let generation = 0;
  let visited = false;

  async function loadProcess(): Promise<void> {
    const id = toValue(productId);
    if (!id || loaded.value) return;
    const current = generation;
    processLoading.value = true;
    try {
      const card: ProcessCard | null = await api.request(
        api.path(toValue(companyId), toValue(venueId), id, toValue(serviceSessionId)),
      );
      if (current !== generation) return;
      if (card) {
        processDraft.value = cloneDraft(card.draft);
      }
      loaded.value = true;
    } catch (error) {
      if (current === generation)
        processError.value = error instanceof Error ? error.message : "Не удалось загрузить карту.";
    } finally {
      if (current === generation) processLoading.value = false;
    }
  }

  async function openProcess(output: { amount: string; unit: string } | null): Promise<void> {
    processError.value = "";
    processReady.value = false;
    processMode.value = true;
    const current = generation;
    await loadProcess();
    if (current !== generation) return;
    if (processError.value) {
      processMode.value = false;
      return;
    }
    if (!visited) {
      workingDraft.value = cloneDraft(processDraft.value);
      visited = true;
    }
    if (!workingDraft.value.output) workingDraft.value.output = output;
    processReady.value = true;
  }
  function applyProcess(): ProcessDraft {
    processDraft.value = cloneDraft(workingDraft.value);
    processApplied.value = true;
    processMode.value = false;
    return processDraft.value;
  }
  function resetProcess(): void {
    generation++;
    visited = false;
    loaded.value = false;
    processMode.value = false;
    processApplied.value = false;
    processLoading.value = false;
    processReady.value = false;
    processError.value = "";
    processDraft.value = { operations: [], output: null };
    workingDraft.value = { operations: [], output: null };
  }
  return {
    processMode,
    processApplied,
    processError,
    processLoading,
    processReady,
    processDraft,
    workingDraft,
    loadProcess,
    openProcess,
    applyProcess,
    resetProcess,
  };
}

function cloneDraft(draft: ProcessDraft): ProcessDraft {
  return JSON.parse(JSON.stringify(draft)) as ProcessDraft;
}
