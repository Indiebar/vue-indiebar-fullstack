<template>
  <PublicEntryScreen />
</template>

<script setup lang="ts">
import { appendResponseHeader, setResponseHeader } from "h3";
import PublicEntryScreen from "~/components/entrypoints/PublicEntryScreen.vue";
import { useIdentityFlow } from "~/features/identity/composables/useIdentityFlow";

defineOptions({ name: "LandingPage" });

if (import.meta.server) {
  const event = useRequestEvent();
  const cookie = useRequestHeaders(["cookie"]).cookie ?? "";
  const hasSession = cookie
    .split(";")
    .some((part) => /^(?:__Host-)?indiebar_session=/.test(part.trim()));

  if (event) {
    // Ответ лендинга зависит от сессии пользователя.
    appendResponseHeader(event, "vary", "Cookie");
    if (hasSession) setResponseHeader(event, "cache-control", "private, no-store");
  }

  if (hasSession) {
    const identity = useIdentityFlow();
    await identity.loadSession();
  }
}

useSeoMeta({
  title: "IndieBar — рабочее пространство барной команды",
  description:
    "Создавайте и поддерживайте технологические карты бара в одном рабочем пространстве.",
  ogTitle: "IndieBar — технологические карты бара",
  ogDescription: "Рецептуры и продукты барной команды в одном месте.",
  ogType: "website",
  ogLocale: "ru_RU",
});

const publicSiteOrigin = usePublicSiteOrigin();
useHead(() => ({
  link: publicSiteOrigin.value
    ? [{ rel: "canonical", href: new URL("/", publicSiteOrigin.value).toString() }]
    : [],
  meta: publicSiteOrigin.value
    ? [{ property: "og:url", content: new URL("/", publicSiteOrigin.value).toString() }]
    : [],
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: "IndieBar",
        description: "Рабочее пространство для барной команды.",
        inLanguage: "ru",
      }),
    },
  ],
}));
</script>
