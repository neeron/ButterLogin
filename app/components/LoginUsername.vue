<template>
  <div>
    <h1 class="login-heading">Who are you?</h1>

    <div v-if="samlRequestId" class="saml-badge">
      <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
      </svg>
      SAML request
    </div>

    <form @submit.prevent="handleSubmit" id="login-username-form">
      <div class="form-group">
        <input id="login-name" v-model="loginName" type="text" class="form-input" placeholder="Email or username"
          autocomplete="username" autofocus required :disabled="loading" />
      </div>

      <button id="btn-continue" type="submit" class="btn btn--primary" :disabled="loading || !loginName.trim()">
        <span v-if="loading" class="spinner"></span>
        <span v-else class="btn__text">Continue</span>
      </button>

      <div v-if="knownSessionsCookie && knownSessionsCookie.length > 0" style="margin-top: var(--space-4); text-align: left;">
        <span style="font-size: var(--text-sm); color: var(--color-text-muted);">Already signed in? </span>
        <a href="#" @click.prevent="currentStep = 'account-picker'" class="auth-footer__link" style="font-size: var(--text-sm);">Choose an account</a>
      </div>
    </form>

    <div v-if="activeIdps && activeIdps.length > 0" class="idp-section">
      <div class="divider">
        <span class="divider__text">or</span>
      </div>

      <div class="idp-list">
        <button v-for="idp in activeIdps" :key="idp.id" type="button" class="btn btn--secondary btn--idp"
          :disabled="loading" @click="startIdpLogin(idp.id)">
          <span class="btn__text">Continue with {{ idp.name }}</span>
        </button>
      </div>
    </div>

    <div class="auth-footer">
      <p class="auth-footer__text">
        <a href="https://github.com/neeron/ButterLogin" target="_blank" rel="noopener"
          class="auth-footer__link">ButterLogin</a> for <a href="https://zitadel.com" target="_blank"
          rel="noopener" class="auth-footer__link">Zitadel</a>.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, watch } from 'vue'

const { checkUsername, loading, samlRequestId, activeIdps, fetchActiveIdps, startIdpLogin, knownSessionsCookie, currentStep, prefilledUsername } = useAuth()
const loginName = ref(prefilledUsername.value || '')

watch(prefilledUsername, (val) => {
  if (val) loginName.value = val
})

onMounted(() => {
  fetchActiveIdps()
})

async function handleSubmit() {
  if (loginName.value.trim()) {
    await checkUsername(loginName.value.trim())
  }
}
</script>
