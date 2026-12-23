import { productsControllerSearch } from "@indiebar/api-client/products";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";
import { scopedProductApiFetch } from "~/features/products/composables/scopedProductApiFetch";
import {
  normalizeProductSearchItem,
  type ProductSearchItemResponse,
} from "~/features/products/types";
import { requestApi } from "~/utils/api-response";

export function useStationProducts(
  companyId: () => string,
  venueId: () => string,
  sessionId: () => string | undefined,
) {
  const identity = useIdentityFlow();
  return async (id: string, name: string) => {
    const company = companyId();
    const venue = venueId();
    const session = sessionId();
    const fetch = session
      ? scopedProductApiFetch(
          identity.apiFetch,
          `/api/v1/internal/service-sessions/${session}/companies/${company}/venues/${venue}/products`,
        )
      : identity.apiFetch;
    const items = await requestApi<ProductSearchItemResponse[]>(
      productsControllerSearch(
        company,
        venue,
        { query: name, scope: "COMPONENT" },
        { credentials: "include" },
        fetch,
      ),
    );
    const item = items.find((product) => product.id === id);
    if (!item) throw new Error("Продукт отсутствует в доступном каталоге.");
    return normalizeProductSearchItem(item);
  };
}
