<template>
  <div>
    <h1 class="login-heading">Who are you?</h1>

    <div v-if="samlRequestId" class="saml-badge">
      <span class="i-lucide-shield size-3" aria-hidden="true" />
      SAML request
    </div>

    <form @submit.prevent="handleSubmit" id="login-username-form">
      <div class="form-group">
        <input id="login-name" v-model="loginName" type="text" class="form-input" placeholder="Email or username"
          autocomplete="username" autofocus required :disabled="loading" />
      </div>

      <button id="btn-continue" type="submit" class="btn-primary" :disabled="loading || !loginName.trim()">
        <span v-if="loading" class="spinner"></span>
        <span v-else>Continue</span>
      </button>

      <div v-if="knownSessionsCookie && knownSessionsCookie.length > 0" class="mt-4 text-left">
        <span class="text-sm text-ink-muted">Already signed in? </span>
        <a href="#" @click.prevent="currentStep = 'account-picker'" class="auth-footer-link text-sm">Choose an account</a>
      </div>
    </form>

    <div v-if="activeIdps && activeIdps.length > 0" class="mt-4">
      <div class="divider">
        <span>or</span>
      </div>

      <div class="flex flex-col gap-2">
        <button v-for="idp in activeIdps" :key="idp.id" type="button" class="btn-secondary"
          :disabled="loading" @click="startIdpLogin(idp.id)">
          <span>Continue with {{ idp.name }}</span>
        </button>
      </div>
    </div>

    <div class="mt-8">
      <p class="text-xs text-ink-muted">
        <a href="https://github.com/neeron/ButterLogin" target="_blank" rel="noopener"
          class="auth-footer-link">ButterLogin</a> for <a href="https://zitadel.com" target="_blank"
          rel="noopener" class="auth-footer-link">Zitadel</a>.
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
