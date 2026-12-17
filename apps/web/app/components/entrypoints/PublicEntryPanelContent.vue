<template>
  <LandingPanelMotion
    :state-key="`${flow.mode.value}-${flow.registration.step.value}-${flow.recoveryStep.value}`"
  >
    <RegistrationForm
      v-if="flow.mode.value === 'register' && flow.registration.step.value === 'details'"
      v-model:company-name="flow.registration.form.companyName"
      v-model:venue-name="flow.registration.form.venueName"
      v-model:full-name="flow.registration.form.fullName"
      v-model:initial-role="flow.registration.form.initialRole"
      v-model:email="flow.registration.form.email"
      v-model:password="flow.registration.form.password"
      v-model:password-confirmation="flow.registration.form.passwordConfirmation"
      :password-confirmation-error="flow.registration.passwordConfirmationError.value"
      :busy="flow.busy.value"
      :disabled="flow.formsDisabled.value"
      @submit="flow.run(flow.submitRegistration)"
    />
    <EmailConfirmationForm
      v-else-if="flow.mode.value === 'register'"
      v-model:code="flow.registration.form.code"
      :email="flow.registration.form.email"
      :busy="flow.busy.value"
      :disabled="flow.formsDisabled.value"
      @submit="flow.run(flow.verifyRegistration)"
      @resend="flow.run(flow.resendRegistrationCode)"
      @edit="flow.registration.editDetails"
    />
    <LoginForm
      v-else-if="flow.mode.value === 'login'"
      v-model:email="flow.identity.credentials.email"
      v-model:password="flow.identity.credentials.password"
      :busy="flow.busy.value"
      :disabled="flow.busy.value"
      @submit="flow.run(flow.login)"
      @recover="flow.changeMode('recover')"
    />
    <PasswordRecoveryForm
      v-else-if="flow.mode.value === 'recover'"
      v-model:email="flow.identity.credentials.email"
      v-model:code="flow.identity.credentials.recoveryCode"
      v-model:new-password="flow.identity.credentials.newPassword"
      :step="flow.recoveryStep.value"
      :busy="flow.busy.value"
      :disabled="flow.formsDisabled.value"
      @request="flow.run(flow.requestRecovery)"
      @complete="flow.run(flow.completeRecovery)"
      @back="flow.changeMode('login')"
    />
  </LandingPanelMotion>

  <AppMessage v-if="flow.notice.value" severity="success" :closable="false" class="mt-5 w-full">
    {{ flow.notice.value }}
  </AppMessage>
  <AppMessage v-if="flow.errorMessage.value" severity="error" :closable="false" class="mt-5 w-full">
    {{ flow.errorMessage.value }}
  </AppMessage>
</template>

<script setup lang="ts">
import LandingPanelMotion from "~/components/entrypoints/LandingPanelMotion.vue";
import type { usePublicEntryFlow } from "~/composables/usePublicEntryFlow";
import EmailConfirmationForm from "~/features/registration/components/EmailConfirmationForm.vue";
import RegistrationForm from "~/features/registration/components/RegistrationForm.vue";
import LoginForm from "~/features/identity/components/LoginForm.vue";
import PasswordRecoveryForm from "~/features/identity/components/PasswordRecoveryForm.vue";

const props = defineProps<{ flow: ReturnType<typeof usePublicEntryFlow> }>();
const flow = props.flow;
</script>
