import tailwindcss from "@tailwindcss/vite";
import { createRequire } from "node:module";
import { primeVueRussianLocale } from "./primevue-locale";

const vueQueryRequire = createRequire(
  createRequire(import.meta.url).resolve("@tanstack/vue-query"),
);
const applicationShellAssets = new Set<string>();
const normalizeNuxtAsset = (asset: string) => asset.replace(/^\/?_nuxt\//, "");

export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  app: {
    head: {
      htmlAttrs: { lang: "ru" },
      link: [{ rel: "icon", type: "image/png", href: "/favicon.png" }],
    },
  },
  devtools: { enabled: false },
  css: ["~/assets/css/main.css", "~/assets/css/landing-motion.css"],
  modules: ["@primevue/nuxt-module", "@vite-pwa/nuxt", "nuxt-security"],
  security: {
    strict: true,
    nonce: true,
    headers: {
      contentSecurityPolicy: {
        "base-uri": ["'none'"],
        "connect-src": ["'self'"],
        "default-src": ["'none'"],
        "font-src": ["'self'", "data:"],
        "form-action": ["'self'"],
        "frame-ancestors": ["'none'"],
        "img-src": ["'self'", "data:"],
        "manifest-src": ["'self'"],
        "object-src": ["'none'"],
        "script-src": ["'self'", "'strict-dynamic'", "'nonce-{{nonce}}'"],
        "script-src-attr": ["'none'"],
        "style-src": ["'self'", "'unsafe-inline'"],
        "upgrade-insecure-requests": process.env.NODE_ENV === "production",
        "worker-src": ["'self'"],
      },
      crossOriginEmbedderPolicy: false,
      strictTransportSecurity: false,
    },
    requestSizeLimiter: false,
    rateLimiter: false,
    xssValidator: false,
    corsHandler: false,
    allowedMethodsRestricter: false,
    csrf: false,
    removeLoggers: false,
  },
  primevue: {
    autoImport: true,
    importTheme: { from: "~~/primevue-theme", as: "indieBarTheme" },
    components: {
      include: [
        "Button",
        "Card",
        "AutoComplete",
        "CascadeSelect",
        "MultiSelect",
        "Textarea",
        "Divider",
        "Drawer",
        "FloatLabel",
        "InputText",
        "Message",
        "OverlayBadge",
        "Password",
        "PanelMenu",
        "ProgressSpinner",
        "Select",
        "Tag",
        "Toast",
      ],
    },
    composables: { include: [] },
    options: {
      locale: primeVueRussianLocale,
      pt: {
        select: { emptyMessage: { class: "text-xs text-color-secondary" } },
        multiselect: { emptyMessage: { class: "text-xs text-color-secondary" } },
        autocomplete: { emptyMessage: { class: "text-xs text-color-secondary" } },
      },
    },
  },
  vite: {
    optimizeDeps: {
      // Сгенерированный клиент меняется без обновления lockfile. Vite должен читать
      // актуальные исходники, чтобы не отдавать устаревшие экспорты из кеша.
      exclude: ["@indiebar/api-client"],
    },
    resolve: {
      alias: {
        // Nuxt исключает этот пакет из оптимизации. Явно выбираем браузерный ESM,
        // иначе импорт из подготовленного vue-query разрешается в CommonJS.
        "@vue/devtools-api": vueQueryRequire.resolve("@vue/devtools-api/lib/esm/index.js"),
      },
    },
    devtools: false,
    plugins: [tailwindcss()],
  },
  pwa: {
    registerType: "prompt",
    client: {
      installPrompt: "indiebar:pwa-install-dismissed",
    },
    manifest: {
      name: "IndieBar",
      short_name: "IndieBar",
      description: "Рабочее пространство бара",
      lang: "ru",
      display: "standalone",
      start_url: "/",
      theme_color: "#17211e",
      background_color: "#f7f8f7",
      icons: [
        {
          src: "/pwa-icon.svg",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "any",
        },
      ],
    },
    workbox: {
      globPatterns: ["**/*.{js,css,svg,png,ico,woff2}"],
      runtimeCaching: [
        {
          urlPattern: /\/_nuxt\/.*\.(?:js|css)(?:\?.*)?$/i,
          handler: "CacheFirst",
          options: {
            cacheName: "indiebar-app-assets",
            expiration: { maxEntries: 200, maxAgeSeconds: 30 * 24 * 60 * 60 },
          },
        },
      ],
    },
  },
  typescript: {
    strict: true,
    typeCheck: false,
  },
  runtimeConfig: {
    public: {
      apiBaseUrl: "",
      siteUrl: "",
    },
  },
  routeRules: {
    "/invitations": {
      security: { headers: { referrerPolicy: "no-referrer" } },
      headers: {
        "cache-control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
    "/invitations/**": {
      security: { headers: { referrerPolicy: "no-referrer" } },
      headers: {
        "cache-control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    },
    "/app/**": {
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    },
    "/internal/**": {
      headers: { "X-Robots-Tag": "noindex, nofollow" },
    },
  },
  build: {
    // В dev транспиляция добавляет пакет в optimizeDeps.exclude. Production
    // сохраняет прежнюю обработку TypeScript, dev использует предварительную сборку.
    transpile: [({ isDev }) => !isDev && "@indiebar/api-client"],
  },
  hooks: {
    "build:manifest": (manifest) => {
      applicationShellAssets.clear();
      const visited = new Set<string>();
      const collectShellAssets = (key: string) => {
        if (visited.has(key)) return;
        visited.add(key);
        const chunk = manifest[key];
        if (!chunk) return;
        if (chunk.file) applicationShellAssets.add(normalizeNuxtAsset(chunk.file));
        chunk.css?.forEach((asset) => applicationShellAssets.add(normalizeNuxtAsset(asset)));
        chunk.assets?.forEach((asset) => applicationShellAssets.add(normalizeNuxtAsset(asset)));
        chunk.imports?.forEach(collectShellAssets);
      };
      const publicEntry = Object.entries(manifest).find(
        ([key, chunk]) => key.endsWith("pages/index.vue") || chunk.src?.endsWith("pages/index.vue"),
      );
      if (publicEntry) collectShellAssets(publicEntry[0]);

      const demoSources = new Set([
        "components/entrypoints/PublicHomeDemo.vue",
        "components/entrypoints/PublicScheduleDemo.vue",
        "components/entrypoints/PublicCocktailsDemo.vue",
      ]);
      const visitedPrefetchChunks = new Set<string>();
      const disableDemoPrefetch = (key: string) => {
        if (visitedPrefetchChunks.has(key)) return;
        visitedPrefetchChunks.add(key);
        const chunk = manifest[key];
        if (!chunk) return;
        chunk.prefetch = false;
        chunk.imports?.forEach(disableDemoPrefetch);
        [...(chunk.css ?? []), ...(chunk.assets ?? [])].forEach((asset) => {
          if (manifest[asset]) manifest[asset].prefetch = false;
        });
      };
      for (const [key, chunk] of Object.entries(manifest)) {
        if (demoSources.has(chunk.src ?? key)) disableDemoPrefetch(key);
      }

      // Не загружать рабочие экраны CRM в фоне на публичном лендинге.
      for (const chunk of Object.values(manifest)) {
        if (chunk.src?.startsWith("pages/app/")) chunk.prefetch = false;
      }
    },
    "pwa:beforeBuildServiceWorker": (options) => {
      const transforms = options.workbox?.manifestTransforms ?? [];
      transforms.push((entries) => ({
        manifest: entries.filter(({ url }) => {
          const asset = normalizeNuxtAsset(url);
          return !/\.(?:m?js|css)$/i.test(asset) || applicationShellAssets.has(asset);
        }),
        warnings: [],
      }));
      if (options.workbox) options.workbox.manifestTransforms = transforms;
    },
  },
  nitro: {
    devProxy: {
      "/api": "http://localhost:3001/api",
    },
  },
});
