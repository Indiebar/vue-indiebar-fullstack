<template>
  <main ref="landingRoot" class="public-page min-h-screen px-4 pb-2 sm:px-6">
    <div class="mx-auto flex min-h-[calc(100vh-1rem)] max-w-6xl flex-col">
      <section class="landing-welcome-section" data-landing-section="1">
        <TransitionGroup
          tag="div"
          name="public-entry"
          class="public-entry-layout flex-1"
          :class="{
            'public-entry-layout--active': isEntryPanelVisible,
            'public-entry-layout--mobile-workspaces': hasPublicWorkspaces,
          }"
        >
          <section key="hero" class="public-entry-hero">
            <div class="landing-welcome-copy" data-landing-critical data-landing-reveal>
              <h1 class="brand-eyebrow text-sm font-semibold uppercase tracking-[0.22em]">
                <LandingRevealText text="IndieBar" />
              </h1>
              <p class="brand-description mt-3 max-w-xl text-sm leading-6">
                <LandingRevealText text="Рабочее пространство для барной команды." :delay="60" />
              </p>
              <p class="brand-description max-w-xl mt-3 text-xs leading-7">
                <LandingRevealText text="Ничего лишнего." :delay="120" />
              </p>
            </div>
            <div
              class="public-entry-actions mt-3 flex flex-wrap items-center gap-3"
              data-landing-critical
              data-landing-reveal="actions"
              :class="{ 'public-entry-actions--mobile-workspaces': isMobileWorkspaceAvailable }"
            >
              <Button
                v-if="!flow.identity.currentUser.value"
                type="button"
                label="Зарегистрировать компанию"
                size="small"
                :aria-expanded="isEntryActionExpanded('register')"
                @click="handleEntryAction('register')"
              />
              <Button
                v-else-if="flow.identity.currentUser.value.accountStatus !== 'PENDING_DELETION'"
                type="button"
                label="Зарегистрировать компанию"
                size="small"
                :aria-expanded="flow.mode.value === 'company'"
                @click="flow.toggleMode('company')"
              />
              <Button
                v-if="hasPublicWorkspaces"
                type="button"
                label="Рабочие пространства"
                class="public-entry-mobile-workspaces-button"
                size="small"
                severity="secondary"
                variant="outlined"
                :aria-expanded="workspacesVisible"
                aria-haspopup="dialog"
                @click="workspacesVisible = true"
              />
              <Button
                v-if="isLoginButtonVisible"
                type="button"
                size="small"
                severity="primary"
                variant="outlined"
                :label="flow.mode.value === 'recover' ? 'Восстановить пароль' : 'Войти'"
                :aria-expanded="
                  isEntryActionExpanded(flow.mode.value === 'recover' ? 'recover' : 'login')
                "
                @click="handleEntryAction(flow.mode.value === 'recover' ? 'recover' : 'login')"
              />
            </div>
          </section>

          <section
            v-if="
              isEntryPanelVisible &&
              (!isNarrowViewport ||
                Boolean(flow.identity.currentUser.value) ||
                flow.mode.value === 'landing')
            "
            id="public-entry-panel"
            key="entry-panel"
            class="public-entry-panel auth-panel rounded-2xl border p-4 shadow-sm sm:p-5"
            aria-live="polite"
          >
            <LandingPanelMotion
              v-if="
                flow.identity.currentUser.value &&
                flow.identity.currentUser.value.accountStatus !== 'PENDING_DELETION' &&
                flow.mode.value === 'company' &&
                !isNarrowViewport
              "
            >
              <CompanyCreationScreen
                v-model:company-name="flow.companyForm.companyName"
                v-model:venue-name="flow.companyForm.venueName"
                v-model:initial-role="flow.companyForm.initialRole"
                :busy="flow.busy.value"
                :disabled="flow.formsDisabled.value"
                @submit="flow.run(flow.createCompany)"
                @workspaces="flow.toggleMode('company')"
              />
            </LandingPanelMotion>
            <LandingPanelMotion
              v-else-if="
                flow.identity.currentUser.value?.accountStatus === 'PENDING_DELETION' &&
                flow.mode.value === 'recover'
              "
              :state-key="flow.recoveryStep.value"
            >
              <PasswordRecoveryForm
                v-model:email="flow.identity.credentials.email"
                v-model:code="flow.identity.credentials.recoveryCode"
                v-model:new-password="flow.identity.credentials.newPassword"
                :step="flow.recoveryStep.value"
                :busy="flow.busy.value"
                :disabled="flow.formsDisabled.value"
                @request="flow.run(flow.requestRecovery)"
                @complete="flow.run(flow.completeRecovery)"
                @back="flow.changeMode('landing')"
              />
            </LandingPanelMotion>
            <AccountDeletionPendingPanel
              v-else-if="flow.identity.currentUser.value?.accountStatus === 'PENDING_DELETION'"
              :deletion-scheduled-at="flow.identity.currentUser.value.deletionScheduledAt ?? null"
              :busy="flow.formsDisabled.value"
              :busy-action="flow.busy.value ? 'cancel' : ''"
              :error-message="flow.errorMessage.value"
              @cancel="flow.run(() => flow.cancelAccountDeletion($event))"
              @logout="flow.run(flow.logout)"
              @recover="flow.recoverPendingAccountPassword"
            />
            <template v-else-if="flow.identity.currentUser.value">
              <LandingPanelMotion>
                <OrganizationsPanel
                  :workplaces="flow.organizations.workplaces.value"
                  :companies="flow.organizations.companies.value"
                />
              </LandingPanelMotion>
            </template>
            <PublicEntryPanelContent v-else :flow="flow" />
            <Message
              v-if="flow.identity.currentUser.value && flow.notice.value"
              severity="success"
              :closable="false"
              class="mt-5 w-full"
            >
              {{ flow.notice.value }}
            </Message>
            <Message
              v-if="flow.identity.currentUser.value && flow.errorMessage.value"
              severity="error"
              :closable="false"
              class="mt-5 w-full"
            >
              {{ flow.errorMessage.value }}
            </Message>
          </section>
        </TransitionGroup>

        <Dialog
          v-if="isNarrowViewport && !flow.identity.currentUser.value"
          :visible="isMobileAuthDialogOpen"
          :modal="false"
          :header="mobileEntryDialogTitle"
          class="dialog-size-md"
          :close-on-escape="!flow.busy.value"
          :close-button-props="{
            disabled: flow.busy.value,
            severity: 'secondary',
            text: true,
            rounded: true,
          }"
          :pt="{
            pcCloseButton: { root: { class: '!rounded-md' } },
            mask: { style: { backgroundColor: 'var(--p-mask-background)' } },
          }"
          :draggable="false"
          @update:visible="handleMobileAuthDialogVisibility"
        >
          <PublicEntryPanelContent :flow="flow" />
        </Dialog>
      </section>

      <section class="landing-showcase" data-landing-section="2" aria-label="Возможности IndieBar">
        <div class="landing-showcase-viewport">
          <div class="landing-showcase-track">
            <section class="landing-home-section" aria-labelledby="landing-home-title">
              <div class="landing-home-copy" data-landing-reveal>
                <p class="brand-eyebrow text-sm font-semibold uppercase tracking-[0.22em]">
                  <LandingRevealText text="ГЛАВНЫЙ ЭКРАН" />
                </p>
                <h2
                  id="landing-home-title"
                  class="brand-description mt-3 max-w-xl text-sm leading-6"
                >
                  <LandingRevealText text="Настройте главный экран под себя." />
                </h2>
                <p class="brand-description max-w-xl mt-3 text-xs leading-7">
                  <LandingRevealText
                    text="Вся важная информация и полезные функции для работы доступны в один клик."
                  />
                </p>
              </div>
              <div data-landing-reveal="demo">
                <PublicHomeDemo :hydrate-on-visible="{ rootMargin: '400px' }" />
              </div>
            </section>

            <section class="landing-home-section" aria-labelledby="landing-schedule-title">
              <div class="landing-home-copy" data-landing-reveal>
                <p class="brand-eyebrow text-sm font-semibold uppercase tracking-[0.22em]">
                  <LandingRevealText text="ГРАФИК РАБОТЫ" />
                </p>
                <h2
                  id="landing-schedule-title"
                  class="brand-description mt-3 max-w-xl text-sm leading-6"
                >
                  <LandingRevealText text="Забудьте о неудобных таблицах." />
                </h2>
                <p class="brand-description mt-3 max-w-xl text-xs leading-7">
                  <LandingRevealText text="Современный график и удобная настройка смен." />
                </p>
              </div>
              <div data-landing-reveal="demo">
                <PublicScheduleDemo :hydrate-on-visible="{ rootMargin: '400px' }" />
              </div>
            </section>

            <section class="landing-home-section" aria-labelledby="landing-catalog-title">
              <div class="landing-home-copy" data-landing-reveal>
                <p class="brand-eyebrow text-sm font-semibold uppercase tracking-[0.22em]">
                  <LandingRevealText text="Каталог" />
                </p>
                <h2
                  id="landing-catalog-title"
                  class="brand-description mt-3 max-w-xl text-sm leading-6"
                >
                  <LandingRevealText text="Создавайте коктейли, ингредиенты и гарниры." />
                </h2>
                <p class="brand-description max-w-xl mt-3 text-xs leading-7">
                  <LandingRevealText text="Удобный поиск и просмотр всех составляющих." />
                </p>
              </div>
              <div data-landing-reveal="demo">
                <PublicCocktailsDemo :hydrate-on-visible="{ rootMargin: '400px' }" />
              </div>
            </section>
          </div>
        </div>
      </section>

      <section
        class="landing-about-section"
        data-landing-section="3"
        aria-labelledby="landing-about-title"
      >
        <div class="landing-about-copy" data-landing-reveal>
          <h2
            id="landing-about-title"
            class="brand-eyebrow text-base font-semibold uppercase tracking-[0.22em]"
          >
            <LandingRevealText text="Создано барменами для барной индустрии" />
          </h2>
          <div class="mt-3 space-y-3">
            <p class="brand-description text-sm leading-6">
              <LandingRevealText
                :delay="100"
                text="IndieBar появился из знакомой нам боли: повседневная работа барной команды разбросана по чатам, таблицам и заметкам, а важная информация часто живёт только в чьей-то голове. Из-за этого приходится тратить время на поиски и держать слишком многое в памяти."
              />
            </p>
            <p class="brand-description text-sm leading-6">
              <LandingRevealText
                :delay="220"
                text="Мы больше 20 лет работаем в индустрии и знаем эту боль изнутри. Поэтому создали IndieBar — рабочее пространство, где барменеджеры и их команды могут организовать ежедневные задачи в одном месте."
              />
            </p>
            <p class="brand-description text-sm leading-6">
              <LandingRevealText
                :delay="340"
                text="Мы постоянно развиваем IndieBar, опираясь на практический опыт барных команд. Наша цель — чтобы повседневная работа была организованной и понятной, а все нужное было под рукой."
              />
            </p>
          </div>
        </div>
      </section>

      <section
        class="landing-roadmap-section"
        data-landing-section="4"
        aria-labelledby="landing-roadmap-title"
      >
        <header class="landing-roadmap-heading" data-landing-reveal>
          <h2
            id="landing-roadmap-title"
            class="brand-eyebrow text-base font-semibold uppercase tracking-[0.22em]"
          >
            Дорожная карта IndieBar
          </h2>
        </header>

        <ol class="landing-roadmap-list" aria-label="Планы развития IndieBar">
          <li
            v-for="(stage, index) in roadmapStages"
            :key="stage.period"
            class="landing-roadmap-item"
            data-landing-reveal="roadmap"
          >
            <span class="landing-roadmap-marker" aria-hidden="true">{{
              String(index + 1).padStart(2, "0")
            }}</span>
            <article class="landing-roadmap-card">
              <Tag
                :value="stage.period"
                :severity="stage.released ? 'success' : 'secondary'"
                :pt="roadmapTagPt"
              />
              <h3
                class="landing-roadmap-card-title brand-eyebrow text-sm font-semibold uppercase tracking-[0.22em]"
              >
                {{ stage.title }}
              </h3>
              <p class="landing-roadmap-description">{{ stage.description }}</p>
            </article>
          </li>
        </ol>
      </section>

      <section
        class="landing-services-section"
        data-landing-section="5"
        aria-labelledby="landing-services-title"
      >
        <h2
          id="landing-services-title"
          data-landing-reveal
          class="landing-services-heading brand-eyebrow text-base font-semibold uppercase tracking-[0.22em]"
        >
          Услуги
        </h2>
        <div class="landing-services-grid">
          <article
            v-for="(service, index) in landingServices"
            :key="service.title"
            class="landing-service-card"
            data-landing-reveal="service"
            :style="{ '--landing-service-x': `${[0, -3, 3][index]}rem` }"
          >
            <h3
              class="landing-service-title brand-eyebrow text-sm font-semibold uppercase tracking-[0.22em]"
            >
              {{ service.title }}
            </h3>
            <p class="brand-description mt-3 flex-1 text-sm leading-6">
              {{ service.description }}
            </p>
            <Button
              label="Узнать цену"
              size="small"
              severity="secondary"
              variant="outlined"
              disabled
              class="mt-4 self-center"
            />
          </article>
        </div>
      </section>

      <Dialog
        v-if="isMobileCompanyCreation"
        :visible="true"
        :modal="false"
        header="Создание компании"
        class="dialog-size-md"
        :close-on-escape="!flow.busy.value"
        :close-button-props="{
          disabled: flow.busy.value,
          severity: 'secondary',
          text: true,
          rounded: true,
        }"
        :pt="{
          pcCloseButton: { root: { class: '!rounded-md' } },
          mask: { style: { backgroundColor: 'var(--p-mask-background)' } },
        }"
        :draggable="false"
        @update:visible="handleCompanyDialogVisibility"
      >
        <LandingPanelMotion>
          <CompanyCreationScreen
            v-model:company-name="flow.companyForm.companyName"
            v-model:venue-name="flow.companyForm.venueName"
            v-model:initial-role="flow.companyForm.initialRole"
            :busy="flow.busy.value"
            :disabled="flow.formsDisabled.value"
            workspaces-button-label="Рабочие пространства"
            workspaces-button-icon=""
            @submit="flow.run(flow.createCompany)"
            @workspaces="workspacesVisible = true"
          />
        </LandingPanelMotion>
      </Dialog>

      <footer
        class="public-entry-footer grid items-center gap-2"
        :class="{ 'public-entry-footer--guest': !isPublicProfileVisible }"
        aria-label="Панель лендинга"
      >
        <span
          class="landing-section-counter text-sm"
          :aria-label="`Секция ${String(activeLandingSection).padStart(2, '0')} из ${String(landingSectionCount).padStart(2, '0')}`"
        >
          <span class="landing-section-counter-current">{{
            String(activeLandingSection).padStart(2, "0")
          }}</span>
          <span class="landing-section-counter-divider" aria-hidden="true">|</span>
          <span class="landing-section-counter-total">{{
            String(landingSectionCount).padStart(2, "0")
          }}</span>
          <span class="landing-section-counter-progress" aria-hidden="true">
            <span
              v-for="section in landingSectionCount"
              :key="section"
              class="landing-section-counter-step"
              :class="{ 'landing-section-counter-step--active': section === activeLandingSection }"
            />
          </span>
        </span>

        <div v-if="isPublicProfileVisible" class="public-entry-profile-slot">
          <AccountProfileButton
            class="public-entry-profile"
            :full-name="flow.identity.currentUser.value?.fullName ?? ''"
            :compact-name="isPhoneViewport ? compactProfileName : undefined"
            @open="openProfile"
          />
        </div>

        <div class="public-entry-footer-actions">
          <SpeedDial
            v-if="isPhoneViewport"
            :model="mobileActionItems"
            direction="up"
            type="linear"
            show-icon="pi pi-ellipsis-v"
            :rotate-animation="false"
            aria-label="Открыть действия"
            class="public-entry-speed-dial"
            button-class="app-icon-button"
            :button-props="{
              severity: 'secondary',
              variant: 'outlined',
              size: 'small',
              rounded: false,
            }"
            :action-button-props="{
              severity: 'secondary',
              variant: 'outlined',
              size: 'small',
              rounded: false,
            }"
            :pt="{ pcAction: { root: { class: 'app-icon-button' } } }"
          />
          <nav class="public-entry-desktop-actions" aria-label="Действия и связь">
            <Button
              type="button"
              :icon="colorScheme === 'dark' ? 'pi pi-sun' : 'pi pi-moon'"
              :aria-label="
                colorScheme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'
              "
              :aria-pressed="colorScheme === 'dark'"
              class="app-icon-button"
              severity="secondary"
              variant="outlined"
              size="small"
              @click="toggleColorScheme"
            />
            <Button
              type="button"
              aria-label="Telegram пока недоступен"
              disabled
              class="app-icon-button"
              severity="secondary"
              variant="outlined"
              size="small"
            >
              <template #icon>
                <!-- Иконка Telegram из Tabler Icons (MIT), без загрузки всего набора. -->
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="var(--p-primary-color)"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M15 10l-4 4l6 6l4 -16l-18 7l4 2l2 6l3 -4" />
                </svg>
              </template>
            </Button>
            <Button
              type="button"
              icon="pi pi-envelope"
              aria-label="Почта пока недоступна"
              disabled
              class="app-icon-button"
              severity="secondary"
              variant="outlined"
              size="small"
            />
            <NuxtLink v-slot="{ href, navigate }" to="/docs" custom>
              <Button
                as="a"
                :href="href"
                icon="pi pi-question-circle"
                aria-label="Справочный центр"
                class="app-icon-button"
                severity="secondary"
                variant="outlined"
                size="small"
                @click="navigate"
              />
            </NuxtLink>
            <Button
              type="button"
              icon="pi pi-headphones"
              aria-label="Техподдержка"
              class="app-icon-button"
              severity="secondary"
              variant="outlined"
              size="small"
              @click="openSupport"
            />
          </nav>
          <PublicSupportDialog
            v-if="supportRequested"
            ref="publicSupportDialogRef"
            :show-trigger="false"
          />
        </div>

        <Transition name="cookie-notice">
          <section
            v-if="showCookieNotice"
            class="cookie-notice rounded-xl border p-3 text-center shadow-sm"
            aria-label="Уведомление об использовании файлов cookie"
          >
            <p class="text-xs leading-5">
              Мы используем файлы cookie для улучшения работы сайта и повышения эффективности.
              Продолжив пользоваться сайтом, вы даёте свое согласие на применение файлов cookie.
            </p>
            <Button
              type="button"
              label="Согласен"
              size="small"
              severity="success"
              variant="outlined"
              class="mt-2"
              @click="acceptCookieNotice"
            />
          </section>
        </Transition>
      </footer>
    </div>
    <Drawer
      v-if="isMobileWorkspaceAvailable"
      v-model:visible="workspacesVisible"
      dismissable
      header="Рабочие пространства"
      position="right"
      class="drawer-size-md"
      :pt="{ pcCloseButton: { root: { class: '!rounded-md' } } }"
    >
      <LandingPanelMotion>
        <OrganizationsPanel
          ref="organizationsPanelRef"
          :workplaces="flow.organizations.workplaces.value"
          :companies="flow.organizations.companies.value"
          :create-action-in-footer="true"
        />
      </LandingPanelMotion>
      <template #footer>
        <div v-if="organizationsPanelRef?.createTargets.length" class="flex w-full flex-col gap-2">
          <Button
            v-for="target in organizationsPanelRef.createTargets"
            :key="target.company.id"
            type="button"
            :label="createWorkspaceButtonLabel(target.company.name)"
            size="small"
            class="w-full"
            @click="organizationsPanelRef.openCreateWorkspace(target.company.id)"
          />
        </div>
      </template>
    </Drawer>
    <AccountProfileDrawer
      v-if="profileRequested"
      v-model:visible="profileVisible"
      allow-account-deletion
    />
  </main>
</template>

<script setup lang="ts">
import LandingPanelMotion from "~/components/entrypoints/LandingPanelMotion.vue";
import LandingRevealText from "~/components/entrypoints/LandingRevealText.vue";
import { useLandingMotion } from "~/composables/useLandingMotion";
import type { MenuItem } from "primevue/menuitem";
import AccountProfileButton from "~/features/identity/components/AccountProfileButton.vue";
import OrganizationsPanel from "~/features/organizations/components/OrganizationsPanel.vue";
import { useColorScheme } from "~/composables/useColorScheme";
import { usePublicEntryFlow } from "~/composables/usePublicEntryFlow";

defineOptions({ name: "PublicEntryScreen" });

const PublicHomeDemo = defineLazyHydrationComponent(
  "visible",
  () => import("~/components/entrypoints/PublicHomeDemo.vue"),
);
const PublicScheduleDemo = defineLazyHydrationComponent(
  "visible",
  () => import("~/components/entrypoints/PublicScheduleDemo.vue"),
);
const PublicCocktailsDemo = defineLazyHydrationComponent(
  "visible",
  () => import("~/components/entrypoints/PublicCocktailsDemo.vue"),
);
const AccountDeletionPendingPanel = defineAsyncComponent(
  () => import("~/features/identity/components/AccountDeletionPendingPanel.vue"),
);
const AccountProfileDrawer = defineAsyncComponent(
  () => import("~/features/identity/components/AccountProfileDrawer.vue"),
);
const PublicSupportDialog = defineAsyncComponent(
  () => import("~/features/support/components/PublicSupportDialog.vue"),
);
const CompanyCreationScreen = defineAsyncComponent(
  () => import("~/features/organizations/components/CompanyCreationScreen.vue"),
);
const PublicEntryPanelContent = defineAsyncComponent(
  () => import("~/components/entrypoints/PublicEntryPanelContent.vue"),
);

const { colorScheme, toggleColorScheme } = useColorScheme();
const publicSupportDialogRef = ref<InstanceType<typeof PublicSupportDialog> | null>(null);
const supportRequested = ref(false);
const profileRequested = ref(false);

function openSupport(): void {
  supportRequested.value = true;
  publicSupportDialogRef.value?.open();
}

// При первом клике компонент ещё загружается. Открываем его после появления ref;
// затем сохраняем экземпляр, чтобы закрытие и повторный показ работали как прежде.
watch(publicSupportDialogRef, (dialog) => dialog?.open());

function openProfile(): void {
  profileRequested.value = true;
  profileVisible.value = true;
}

const flow = usePublicEntryFlow();
const organizationsPanelRef = ref<InstanceType<typeof OrganizationsPanel> | null>(null);
const profileVisible = ref(false);
const workspacesVisible = ref(false);
const isMobileAuthDialogOpen = ref(false);
const isNarrowViewport = ref(false);
const isPhoneViewport = ref(false);
let narrowViewportQuery: MediaQueryList | undefined;
let phoneViewportQuery: MediaQueryList | undefined;
const cookieConsentStorageKey = "indiebar-cookie-consent";
const showCookieNotice = ref(false);
const activeLandingSection = ref(1);
const landingSectionCount = 5;
const roadmapStages = [
  {
    released: true,
    period: "4 квартал 2026 года",
    title: "Запуск IndieBar",
    description:
      "Рабочее пространство команды: технологические карты, графики и каталог продукции.",
  },
  {
    period: "1 квартал 2027 года",
    title: "Работа с документами",
    description: "Загрузка, редактирование, отправка и анализ документов.",
  },
  {
    period: "2 квартал 2027 года",
    title: "ИИ-ассистент внутри рабочего пространства",
    description:
      "Ассистент поможет справляться с рутинными задачами и возьмёт на себя часть вашей работы.",
  },
  {
    period: "3 квартал 2027 года",
    title: "Конструктор сайта и меню",
    description:
      "Инструменты для самостоятельного создания и обновления цифрового представления заведения.",
  },
  {
    period: "4 квартал 2027 года",
    title: "Поставщики и интеграции",
    description: "Рабочее пространство для поставщиков и интеграции с r_keeper и iiko.",
  },
];
const roadmapTagPt = {
  root: { style: { fontSize: "0.75rem", padding: "0.125rem 0.375rem" } },
  label: { style: { fontWeight: "400" } },
};
const landingServices = [
  {
    title: "Перенос стационных карт",
    description:
      "Разберём исходные материалы, оформим рецептуры и перенесём технологические карты в IndieBar, чтобы они были доступны команде в рабочем пространстве.",
  },
  {
    title: "Разработка лендинга",
    description:
      "Создадим адаптивную страницу заведения с его концепцией, меню и важной для гостей информацией.",
  },
  {
    title: "Разработка ботов",
    description:
      "Спроектируем и разработаем Telegram-бота, для автоматизации повторяющиеся задачи вашего заведения.",
  },
];
const landingRoot = ref<HTMLElement | null>(null);
useLandingMotion(landingRoot, activeLandingSection);
const createWorkspaceButtonLabel = (companyName: string) =>
  (organizationsPanelRef.value?.createTargets.length ?? 0) > 1
    ? `Создать в «${companyName}»`
    : "Создать рабочее пространство";
const isPublicProfileVisible = computed(
  () =>
    Boolean(flow.identity.currentUser.value) &&
    flow.identity.currentUser.value?.accountStatus !== "PENDING_DELETION",
);
const isEntryPanelVisible = computed(
  () =>
    Boolean(flow.identity.currentUser.value) ||
    flow.mode.value !== "landing" ||
    Boolean(flow.notice.value) ||
    Boolean(flow.errorMessage.value),
);
const isLoginButtonVisible = computed(() => {
  if (flow.identity.currentUser.value) return false;
  if (isNarrowViewport.value) return !isMobileAuthDialogOpen.value;
  return flow.mode.value !== "login" && flow.mode.value !== "recover";
});
const mobileEntryDialogTitle = computed(() => {
  if (flow.mode.value === "register") {
    return flow.registration.step.value === "details" ? "Регистрация" : "Подтверждение адреса";
  }
  return flow.mode.value === "recover" ? "Восстановление пароля" : "Вход";
});
const hasPublicWorkspaces = computed(
  () =>
    Boolean(flow.identity.currentUser.value) &&
    flow.identity.currentUser.value?.accountStatus !== "PENDING_DELETION",
);
const isMobileWorkspaceAvailable = computed(
  () => hasPublicWorkspaces.value && isNarrowViewport.value,
);
const isMobileCompanyCreation = computed(
  () => isMobileWorkspaceAvailable.value && flow.mode.value === "company",
);
const compactProfileName = computed(() => {
  const [firstName, ...nameParts] =
    flow.identity.currentUser.value?.fullName.trim().split(/\s+/).filter(Boolean) ?? [];
  const surname = nameParts.at(-1);

  return firstName && surname ? `${firstName} ${surname[0]}.` : (firstName ?? "");
});
const mobileActionItems = computed<MenuItem[]>(() => [
  {
    label: colorScheme.value === "dark" ? "Светлая тема" : "Тёмная тема",
    icon: colorScheme.value === "dark" ? "pi pi-sun" : "pi pi-moon",
    command: toggleColorScheme,
  },
  { label: "Telegram пока недоступен", icon: "pi pi-send", disabled: true },
  { label: "Почта пока недоступна", icon: "pi pi-envelope", disabled: true },
  { label: "Справочный центр", icon: "pi pi-question-circle", command: () => navigateTo("/docs") },
  {
    label: "Техподдержка",
    icon: "pi pi-headphones",
    command: openSupport,
  },
]);

onMounted(() => {
  showCookieNotice.value = localStorage.getItem(cookieConsentStorageKey) !== "accepted";
  narrowViewportQuery = window.matchMedia("(max-width: 63.999rem)");
  phoneViewportQuery = window.matchMedia("(max-width: 39.999rem)");
  isNarrowViewport.value = narrowViewportQuery.matches;
  isPhoneViewport.value = phoneViewportQuery.matches;
  narrowViewportQuery.addEventListener("change", handleViewportChange);
  phoneViewportQuery.addEventListener("change", handlePhoneViewportChange);
});

onBeforeUnmount(() => {
  narrowViewportQuery?.removeEventListener("change", handleViewportChange);
  phoneViewportQuery?.removeEventListener("change", handlePhoneViewportChange);
});

function acceptCookieNotice(): void {
  localStorage.setItem(cookieConsentStorageKey, "accepted");
  showCookieNotice.value = false;
}

function handleCompanyDialogVisibility(visible: boolean): void {
  if (!visible) flow.toggleMode("company");
}

function handleEntryAction(mode: "register" | "login" | "recover"): void {
  if (isNarrowViewport.value && !flow.identity.currentUser.value) {
    if (isMobileAuthDialogOpen.value && flow.mode.value === mode) {
      isMobileAuthDialogOpen.value = false;
      return;
    }
    if (flow.mode.value !== mode) flow.changeMode(mode);
    isMobileAuthDialogOpen.value = true;
    return;
  }

  if (mode === "recover") flow.changeMode("recover");
  else flow.toggleMode(mode);
}

function isEntryActionExpanded(mode: "register" | "login" | "recover"): boolean {
  if (isNarrowViewport.value) {
    return isMobileAuthDialogOpen.value && flow.mode.value === mode;
  }
  return flow.mode.value === mode;
}

function handleMobileAuthDialogVisibility(visible: boolean): void {
  isMobileAuthDialogOpen.value = visible;
}

function handleViewportChange(event: MediaQueryListEvent): void {
  isNarrowViewport.value = event.matches;
  if (!event.matches) {
    workspacesVisible.value = false;
    isMobileAuthDialogOpen.value = false;
  }
}

function handlePhoneViewportChange(event: MediaQueryListEvent): void {
  isPhoneViewport.value = event.matches;
}
</script>

<style scoped>
.public-entry-footer {
  position: fixed;
  z-index: 20;
  bottom: 0.5rem;
  left: 50%;
  width: fit-content;
  max-width: min(72rem, calc(100% - 2rem));
  padding: 0.375rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  background: var(--p-content-background);
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 5%);
  grid-template-columns: auto auto auto;
  translate: -50% 0;
}

.landing-section-counter {
  justify-self: start;
}

.public-entry-footer-actions {
  min-width: 0;
  justify-self: end;
}

.public-entry-profile-slot {
  display: flex;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  justify-content: center;
  align-self: center;
}

:deep(.public-entry-profile) {
  min-width: 7.25rem;
  max-width: 100%;
}

:deep(.public-entry-profile .p-button.account-profile-button) {
  display: inline-flex;
  min-width: 7.25rem;
  max-width: 100%;
  align-items: center;
  justify-content: center;
}

:deep(.public-entry-profile .p-button.account-profile-button .p-button-icon),
:deep(.public-entry-profile .p-button.account-profile-button .p-button-label) {
  align-self: center;
}

:deep(.public-entry-profile .p-button.account-profile-button .p-button-label) {
  flex: 1 1 auto;
}

.cookie-notice {
  position: absolute;
  bottom: calc(100% + 0.75rem);
  left: 50%;
  width: 40%;
  max-width: 28rem;
  translate: -50% 0;
  background: var(--p-content-background);
  border-color: var(--p-content-border-color);
  color: var(--p-content-color);
}

.cookie-notice-enter-active,
.cookie-notice-leave-active {
  transition:
    opacity 280ms ease,
    transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.cookie-notice-enter-from,
.cookie-notice-leave-to {
  opacity: 0;
  transform: translateY(0.5rem);
}

.public-entry-desktop-actions {
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.public-entry-speed-dial {
  display: none;
  position: relative;
}

@media (max-width: 39.999rem) {
  .public-entry-footer {
    grid-template-areas: "counter actions profile";
    grid-template-columns: max-content 2rem 7.25rem;
  }

  .landing-section-counter {
    grid-area: counter;
    width: max-content;
    min-width: max-content;
    flex-shrink: 0;
    white-space: nowrap;
  }

  .public-entry-profile-slot {
    grid-area: profile;
    width: 7.25rem;
    min-width: 7.25rem;
    flex: 0 0 7.25rem;
    justify-self: end;
  }

  :deep(.public-entry-profile) {
    width: 7.25rem;
    max-width: 7.25rem;
  }

  :deep(.public-entry-profile .p-button.account-profile-button) {
    width: 100%;
  }

  .public-entry-footer-actions {
    grid-area: actions;
    display: flex;
    align-items: center;
    justify-self: center;
  }

  .public-entry-speed-dial {
    display: block !important;
  }

  .public-entry-desktop-actions {
    display: none !important;
  }
}

@media (min-width: 40rem) {
  .public-entry-speed-dial {
    display: none !important;
  }
}

@media (min-width: 40rem) and (max-width: 63.999rem) {
  .public-entry-footer {
    width: max-content;
    grid-template-areas: "counter profile actions";
    grid-template-columns: max-content max-content max-content;
  }

  .landing-section-counter {
    grid-area: counter;
  }

  .public-entry-profile-slot {
    grid-area: profile;
    width: max-content;
    justify-self: center;
  }

  .public-entry-footer-actions {
    grid-area: actions;
    min-width: max-content;
  }
}

.public-entry-footer.public-entry-footer--guest {
  grid-template-areas: "counter actions";
  grid-template-columns: max-content auto;
}

.public-entry-footer--guest .landing-section-counter {
  grid-area: counter;
}

.public-entry-footer--guest .public-entry-footer-actions {
  grid-area: actions;
}

:deep(.p-speeddial-action) {
  width: 2rem;
  height: 2rem;
  background-color: var(--p-content-background) !important;
}

:deep(.p-speeddial-action .p-button-icon) {
  width: 0.875rem;
  height: 0.875rem;
  font-size: 0.875rem;
}

:deep(.public-entry-speed-dial .p-speeddial-list) {
  position: absolute;
  bottom: calc(100% + 0.5rem);
  left: 50%;
  right: auto;
  padding: 0.375rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  background-color: var(--p-content-background) !important;
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 5%);
  opacity: 0;
  transform: translate(-50%, 0.5rem);
  transition:
    opacity 180ms ease,
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s linear 180ms;
  visibility: hidden;
}

:deep(.public-entry-speed-dial.p-speeddial-open .p-speeddial-list) {
  opacity: 1;
  transform: translate(-50%, 0);
  transition:
    opacity 180ms ease,
    transform 180ms cubic-bezier(0.22, 1, 0.36, 1),
    visibility 0s;
  visibility: visible;
}

:deep(.public-entry-speed-dial .p-speeddial-item) {
  transform: none !important;
  opacity: 1 !important;
  transition: none !important;
}

.landing-welcome-section {
  display: flex;
  min-height: 100dvh;
  align-items: center;
}

.public-entry-layout {
  position: relative;
  display: grid;
  min-height: 100dvh;
  grid-template-columns: minmax(0, 1fr);
  align-content: center;
  align-items: center;
  transition:
    grid-template-columns 280ms cubic-bezier(0.22, 1, 0.36, 1),
    column-gap 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.public-entry-layout--active {
  grid-template-columns: minmax(0, 1fr) 22.5rem;
  column-gap: 2rem;
}

.landing-home-section {
  display: grid;
  min-height: calc(100dvh - 8rem);
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 2rem;
  padding-block: 2rem;
}

.landing-home-copy {
  max-width: 24rem;
}

.landing-about-section {
  display: flex;
  min-height: calc(100dvh - 8rem);
  align-items: center;
  justify-content: center;
  padding-block: 2rem;
}

.landing-about-copy {
  max-width: 48rem;
  margin-inline: auto;
  text-align: center;
}

.landing-roadmap-section {
  padding-block: 2rem 5rem;
}

.landing-roadmap-heading {
  max-width: 42rem;
  margin: 0 auto;
  text-align: center;
}

.landing-roadmap-list {
  --roadmap-row-gap: 1.5rem;

  display: grid;
  max-width: 58rem;
  gap: var(--roadmap-row-gap);
  margin: 1rem auto 0;
  padding: 0;
  list-style: none;
}

.landing-roadmap-item {
  position: relative;
}

.landing-roadmap-item:not(:first-child)::before,
.landing-roadmap-item:not(:last-child)::after {
  position: absolute;
  left: 50%;
  width: 1px;
  background: var(--p-content-border-color);
  content: "";
  pointer-events: none;
}

.landing-roadmap-item:not(:first-child)::before {
  top: 0;
  bottom: 50%;
}

.landing-roadmap-item:not(:last-child)::after {
  top: 50%;
  bottom: calc(-1 * var(--roadmap-row-gap));
}

.landing-roadmap-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 3rem minmax(0, 1fr);
  align-items: start;
}

.landing-roadmap-item:nth-child(odd) .landing-roadmap-card {
  grid-column: 1;
  grid-row: 1;
}

.landing-roadmap-item:nth-child(even) .landing-roadmap-card {
  grid-column: 3;
  grid-row: 1;
}

.landing-roadmap-marker {
  z-index: 1;
  display: grid;
  width: 2rem;
  height: 2rem;
  align-items: center;
  justify-self: center;
  border: 1px solid var(--p-content-border-color);
  border-radius: 50%;
  background: var(--p-content-background);
  color: var(--p-text-muted-color);
  font-size: 0.6875rem;
  font-weight: 600;
  grid-column: 2;
  grid-row: 1;
  align-self: center;
  place-items: center;
}

.landing-roadmap-card {
  min-width: 0;
  padding: 1.25rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-content-border-radius);
  background: var(--p-content-background);
}

.landing-roadmap-card-title {
  margin-top: 0.5rem;
}

.landing-roadmap-description {
  margin-top: 0.5rem;
  color: var(--p-text-muted-color);
  font-size: 0.8125rem;
  line-height: 1.6;
}

.landing-services-section {
  padding-block: 2rem 5rem;
}

.landing-services-heading {
  text-align: center;
}

.landing-services-grid {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 4fr) minmax(0, 3fr);
  gap: 1rem;
  margin-top: 1rem;
}

.landing-service-card {
  display: flex;
  min-width: 0;
  flex-direction: column;
  padding: 1rem;
  text-align: center;
}

.landing-service-card:nth-child(1) {
  grid-column: 2;
  grid-row: 1;
}

.landing-service-card:nth-child(2) {
  grid-column: 1;
  grid-row: 1;
}

.landing-service-card:nth-child(3) {
  grid-column: 3;
  grid-row: 1;
}

@media (orientation: portrait) and (min-width: 40rem) and (max-width: 79.999rem) {
  .landing-services-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .landing-service-card:nth-child(n) {
    grid-column: auto;
    grid-row: auto;
  }
}

@media (orientation: portrait) and (min-width: 64rem) and (max-width: 79.999rem) {
  .landing-home-section,
  .landing-about-section {
    min-height: 0;
  }
}

@media (orientation: landscape) and (min-width: 64rem) and (max-width: 87.999rem) {
  .landing-home-section,
  .landing-about-section {
    min-height: 0;
  }
}

.public-entry-hero {
  grid-column: 1 / -1;
  display: flex;
  width: fit-content;
  max-width: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  margin-inline: auto;
  text-align: center;
  transition: width 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.public-entry-layout--active .public-entry-hero {
  grid-column: 1;
  width: min(100%, 42rem);
  align-items: flex-start;
  margin-right: auto;
  margin-left: 0;
  text-align: left;
}

.public-entry-actions {
  justify-content: center;
}

.public-entry-mobile-workspaces-button {
  display: none;
}

.public-entry-layout--active .public-entry-actions {
  justify-content: flex-start;
}

.public-entry-panel {
  grid-column: 2;
  width: 100%;
}

.public-entry-move {
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.public-entry-enter-active,
.public-entry-leave-active {
  transition:
    opacity 280ms ease,
    transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
}

.public-entry-enter-from,
.public-entry-leave-to {
  opacity: 0;
  transform: translateX(1.5rem);
}

.public-entry-enter-active {
  transition-delay: 50ms;
}

.public-entry-leave-active {
  position: absolute;
  top: 50%;
  right: 0;
  width: 22.5rem;
  translate: 0 -50%;
}

.public-page {
  background: var(--p-surface-50);
  color: var(--p-text-color);
}

.auth-panel {
  background: var(--p-content-background);
  border-color: var(--p-content-border-color);
  color: var(--p-content-color);
}

@media (max-width: 63.999rem) {
  .public-entry-mobile-workspaces-button {
    display: inline-flex;
  }

  .public-entry-footer {
    bottom: 1rem;
  }

  .cookie-notice {
    bottom: calc(100% + 0.75rem);
    left: 0;
    width: 100%;
    max-width: none;
    translate: none;
  }

  .public-entry-layout,
  .public-entry-layout--active {
    min-height: 0;
    grid-template-columns: minmax(0, 1fr);
    row-gap: 1.5rem;
  }

  .public-entry-layout--mobile-workspaces .public-entry-panel {
    display: none;
  }

  .public-entry-layout--active {
    align-content: start;
    padding-block: 2rem;
  }

  .landing-home-section {
    min-height: 0;
    grid-template-columns: minmax(0, 1fr);
    align-content: start;
    align-items: start;
    gap: 1.5rem;
    padding-block: 2rem 4rem;
  }

  .landing-about-section {
    min-height: 0;
    padding-block: 2rem 4rem;
  }

  .landing-roadmap-section {
    padding-block: 2rem 5rem;
  }

  .landing-services-section {
    padding-block: 2rem 5rem;
  }

  .landing-home-copy {
    max-width: 36rem;
    margin-inline: auto;
    text-align: center;
  }

  .landing-roadmap-list {
    --roadmap-row-gap: 1rem;

    max-width: 42rem;
  }

  .public-entry-hero,
  .public-entry-layout--active .public-entry-hero,
  .public-entry-panel {
    grid-column: 1;
    width: 100%;
    margin-inline: auto;
  }

  .public-entry-panel {
    max-width: 28rem;
  }

  .public-entry-enter-from,
  .public-entry-leave-to {
    transform: translateY(1rem);
  }

  .public-entry-leave-active {
    position: static;
    top: auto;
    right: auto;
    width: 100%;
    translate: none;
  }
}

@media (min-width: 40rem) and (max-width: 63.999rem) {
  .public-entry-layout--mobile-workspaces {
    min-height: 100dvh;
    align-content: center;
    padding-block: 0;
  }

  .public-entry-layout--mobile-workspaces .public-entry-hero {
    grid-column: 1;
    width: fit-content;
    max-width: 100%;
    align-items: center;
    margin-inline: auto;
    text-align: center;
  }

  .public-entry-layout--mobile-workspaces .public-entry-actions {
    justify-content: center;
  }
}

@media (max-width: 39.999rem) {
  .landing-services-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .landing-service-card:nth-child(n) {
    grid-column: auto;
    grid-row: auto;
  }

  .landing-roadmap-item:not(:first-child)::before,
  .landing-roadmap-item:not(:last-child)::after {
    left: 0.9375rem;
  }

  .landing-roadmap-item {
    grid-template-columns: 1.875rem minmax(0, 1fr);
    gap: 0.625rem;
  }

  .landing-roadmap-item:nth-child(n) .landing-roadmap-card {
    grid-column: 2;
  }

  .landing-roadmap-marker {
    width: 1.875rem;
    height: 1.875rem;
    grid-column: 1;
  }

  .landing-roadmap-card {
    padding: 1rem;
  }

  .public-entry-layout--active {
    align-content: center;
    padding-block: 0;
  }

  .public-entry-layout--active .public-entry-hero {
    grid-column: 1;
    width: fit-content;
    align-items: center;
    margin-inline: auto;
    text-align: center;
    transition: none;
  }

  .public-entry-layout--active .public-entry-hero.public-entry-move {
    transform: none;
    transition: none;
  }

  .public-entry-layout--active .public-entry-actions {
    justify-content: center;
  }

  .public-entry-layout--mobile-workspaces {
    align-content: center;
    row-gap: 0;
    padding-block: 0;
  }

  .public-entry-layout--mobile-workspaces .public-entry-hero {
    grid-column: 1;
    width: fit-content;
    max-width: 100%;
    align-items: center;
    margin-inline: auto;
    text-align: center;
  }

  .public-entry-layout--mobile-workspaces .public-entry-actions {
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
}

@media (prefers-reduced-motion: reduce) {
  .public-entry-layout,
  .public-entry-move,
  .public-entry-enter-active,
  .public-entry-leave-active,
  .cookie-notice-enter-active,
  .cookie-notice-leave-active {
    transition-duration: 1ms;
    transition-delay: 0ms;
  }
}

:deep(.brand-eyebrow),
:deep(.inline-link) {
  color: var(--p-primary-color);
}

.landing-section-counter {
  display: inline-flex;
  height: 2rem;
  align-items: center;
  gap: 0.375rem;
  padding-inline: 0.5rem;
  border: 1px solid var(--p-content-border-color);
  border-radius: var(--p-button-border-radius);
  background: var(--p-content-background);
  color: var(--p-primary-color);
  box-shadow: none;
  font-variant-numeric: tabular-nums;
}

.landing-section-counter-divider,
.landing-section-counter-total {
  color: var(--p-text-muted-color);
}

.landing-section-counter-progress {
  display: inline-flex;
  align-items: center;
  gap: 0.1875rem;
  margin-left: 0.125rem;
}

.landing-section-counter-step {
  width: 0.25rem;
  height: 0.25rem;
  border-radius: 999px;
  background: var(--p-content-border-color);
  transition:
    width 180ms ease,
    background-color 180ms ease;
}

.landing-section-counter-step--active {
  width: 0.875rem;
  background: var(--p-primary-color);
}

:deep(.brand-description) {
  color: var(--p-text-muted-color);
}

:deep(.workspace-link) {
  border-color: var(--p-content-border-color);
  color: var(--p-content-color);
}

:deep(.workspace-link:hover) {
  border-color: var(--p-primary-color);
}

:deep(.p-password-input) {
  width: 100%;
}

:deep(.p-button.inline-link) {
  display: inline;
  padding: 0;
  vertical-align: baseline;
}

:deep(.p-button.inline-link:hover) {
  background: transparent;
}

:deep(.p-message-content) {
  align-items: flex-start;
}

:global(.app-dark .public-page) {
  background: var(--p-surface-950);
}
</style>
