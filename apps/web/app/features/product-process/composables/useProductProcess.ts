import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import type { ProcessCard } from "../types";

export function useProductProcess() {
  const identity = useIdentityFlow();
  function path(companyId: string, venueId: string, productId: string, serviceSessionId?: string) {
    const prefix = serviceSessionId
      ? `/api/v1/internal/service-sessions/${serviceSessionId}/companies/${companyId}/venues/${venueId}/products`
      : `/api/v1/organizations/companies/${companyId}/venues/${venueId}/products`;
    return `${prefix}/${productId}/process-card`;
  }
  async function request(url: string, method = "GET"): Promise<ProcessCard | null> {
    if (method !== "GET") await identity.refreshCsrf();
    const response = await identity.apiFetch(url, {
      ...(method === "GET"
        ? { credentials: "include" }
        : { ...identity.mutationOptions(), method }),
    });
    const text = await response.text();
    const data = (text ? JSON.parse(text) : null) as ProcessCard | null;
    if (!response.ok) {
      const problem = data as { detail?: string } | null;
      throw new Error(problem?.detail ?? "Не удалось выполнить операцию с картой.");
    }
    return data;
  }
  async function acknowledge(url: string, origin: "station" | "process"): Promise<ProcessCard | null> {
    await identity.refreshCsrf();
    const response = await identity.apiFetch(url + "/review/" + origin, {
      ...identity.mutationOptions(),
      method: "PATCH",
    });
    if (!response.ok) throw new Error("Не удалось подтвердить проверку карты.");
    return (await response.json()) as ProcessCard | null;
  }
  return { path, request, acknowledge };
}
