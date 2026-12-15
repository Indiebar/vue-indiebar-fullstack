import {
  identityControllerCompletePasswordRecovery,
  identityControllerCsrf,
  identityControllerCancelAccountDeletion,
  identityControllerChangePassword,
  identityControllerLogin,
  identityControllerLogout,
  identityControllerLogoutAll,
  identityControllerRequestAccountDeletion,
  identityControllerRecoverPassword,
  identityControllerSession,
  identityControllerStartEmailChange,
  identityControllerUpdateProfileName,
  identityControllerVerifyEmailChange,
} from "@indiebar/api-client/identity";
import type { CurrentUser } from "~/types/user-workspaces";
import { requestApi } from "~/utils/api-response";

type IdentityRequests = {
  session?: Promise<void>;
  sessionVersion: number;
  csrf?: Promise<void>;
};

// Запросы разделяются в пределах одного экземпляра Nuxt, включая отдельные SSR-запросы.
const requestsByApp = new WeakMap<object, IdentityRequests>();

export function useIdentityFlow() {
  const app = useNuxtApp();
  let requests = requestsByApp.get(app);
  if (!requests) {
    requests = { sessionVersion: 0 };
    requestsByApp.set(app, requests);
  }
  const pending = requests;
  const apiFetch = useApiFetch();
  const csrfToken = useState("identity-csrf-token", () => "");
  const currentUser = useState<CurrentUser | null>("identity-current-user", () => null);
  const sessionState = useState<"idle" | "loading" | "authenticated" | "unauthenticated" | "error">(
    "identity-session-state",
    () => "idle",
  );
  const sessionErrorMessage = useState("identity-session-error", () => "");
  const credentials = reactive({
    email: "",
    password: "",
    recoveryCode: "",
    newPassword: "",
  });

  function mutationOptions(): RequestInit {
    return { credentials: "include", headers: { "x-csrf-token": csrfToken.value } };
  }

  async function refreshCsrf(): Promise<void> {
    if (pending.csrf) return pending.csrf;
    const request = (async () => {
      const result = await requestApi<{ token: string }>(
        identityControllerCsrf({ credentials: "include" }, apiFetch),
      );
      csrfToken.value = result.token;
    })();
    pending.csrf = request;
    try {
      await request;
    } finally {
      if (pending.csrf === request) pending.csrf = undefined;
    }
  }

  async function loadSession(force = false): Promise<void> {
    if (pending.session && !force) return pending.session;
    const version = ++pending.sessionVersion;
    sessionState.value = "loading";
    sessionErrorMessage.value = "";
    const request = (async () => {
      try {
        const response = (await identityControllerSession(
          { credentials: "include" },
          apiFetch,
        )) as {
          status: number;
          data: unknown;
        };
        if (version !== pending.sessionVersion) return;
        if (response.status === 401) {
          currentUser.value = null;
          sessionState.value = "unauthenticated";
          return;
        }
        if (response.status < 200 || response.status >= 300) {
          throw new Error("Не удалось проверить сессию. Обновите страницу и попробуйте ещё раз.");
        }
        currentUser.value = response.data as CurrentUser;
        sessionState.value = "authenticated";
      } catch (error) {
        if (version !== pending.sessionVersion) return;
        currentUser.value = null;
        sessionState.value = "error";
        sessionErrorMessage.value =
          error instanceof Error
            ? error.message
            : "Не удалось проверить сессию. Обновите страницу и попробуйте ещё раз.";
      }
    })();
    pending.session = request;
    try {
      await request;
    } finally {
      if (pending.session === request) pending.session = undefined;
    }
  }

  async function login(): Promise<void> {
    await requestApi(
      identityControllerLogin(
        { email: credentials.email, password: credentials.password },
        mutationOptions(),
        apiFetch,
      ),
    );
    await loadSession(true);
  }

  async function requestRecovery(email: string): Promise<void> {
    await requestApi(identityControllerRecoverPassword({ email }, mutationOptions(), apiFetch));
  }

  async function completeRecovery(email: string): Promise<void> {
    await requestApi(
      identityControllerCompletePasswordRecovery(
        {
          email,
          code: credentials.recoveryCode,
          password: credentials.newPassword,
        },
        mutationOptions(),
        apiFetch,
      ),
    );
    credentials.password = "";
    credentials.recoveryCode = "";
    currentUser.value = null;
    await loadSession(true);
  }

  async function updateFullName(fullName: string): Promise<void> {
    await requestApi(
      identityControllerUpdateProfileName({ fullName }, mutationOptions(), apiFetch),
    );
    await loadSession(true);
  }

  async function startEmailChange(newEmail: string, currentPassword: string): Promise<void> {
    await requestApi(
      identityControllerStartEmailChange(
        { newEmail, currentPassword },
        mutationOptions(),
        apiFetch,
      ),
    );
  }

  async function verifyEmailChange(code: string): Promise<void> {
    await requestApi(identityControllerVerifyEmailChange({ code }, mutationOptions(), apiFetch));
    await loadSession(true);
  }

  async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await requestApi(
      identityControllerChangePassword(
        { currentPassword, newPassword },
        mutationOptions(),
        apiFetch,
      ),
    );
  }

  async function requestAccountDeletion(currentPassword: string): Promise<void> {
    await requestApi(
      identityControllerRequestAccountDeletion({ currentPassword }, mutationOptions(), apiFetch),
    );
    await loadSession(true);
  }

  async function cancelAccountDeletion(currentPassword: string): Promise<void> {
    await requestApi(
      identityControllerCancelAccountDeletion({ currentPassword }, mutationOptions(), apiFetch),
    );
    await loadSession(true);
  }

  async function logout(): Promise<void> {
    await requestApi(identityControllerLogout(mutationOptions(), apiFetch));
    currentUser.value = null;
    await loadSession(true);
  }

  async function logoutAll(): Promise<void> {
    await requestApi(identityControllerLogoutAll(mutationOptions(), apiFetch));
    currentUser.value = null;
    await loadSession(true);
  }

  return {
    apiFetch,
    credentials,
    csrfToken,
    currentUser,
    sessionState,
    sessionErrorMessage,
    loadSession,
    login,
    logout,
    logoutAll,
    mutationOptions,
    refreshCsrf,
    requestRecovery,
    completeRecovery,
    updateFullName,
    startEmailChange,
    verifyEmailChange,
    changePassword,
    requestAccountDeletion,
    cancelAccountDeletion,
  };
}
