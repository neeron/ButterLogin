<template>
  <div>
    <button class="back-button" @click="goBack" id="btn-back-passkey">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m15 18-6-6 6-6" />
      </svg>
      Back
    </button>

    <h1 class="login-heading">Fancy pants.</h1>

    <div class="passkey-prompt">
      <p class="passkey-prompt__desc">
        {{ isAuthenticating
          ? 'Follow the prompts from your browser or device.'
          : 'Sign in with your fingerprint, face, or security key.'
        }}
      </p>

      <div v-if="loading" style="margin-bottom: var(--space-4);">
        <span class="spinner spinner--lg"></span>
      </div>

      <button
        v-if="!isAuthenticating"
        id="btn-start-passkey"
        class="btn btn--primary"
        :disabled="loading || !webauthnSupported"
        @click="startPasskey"
      >
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z" />
          <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
        </svg>
        <span class="btn__text">Use Passkey</span>
      </button>

      <p v-if="!webauthnSupported" class="form-hint" style="margin-top: var(--space-3);">
        Your browser doesn't support passkeys. Please use a different method.
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
const { requestPasskeyChallenge, verifyPasskey, loading, goBack } = useAuth()
const { isSupported: webauthnSupported, authenticate } = useWebAuthn()
const isAuthenticating = ref(false)

async function startPasskey() {
  isAuthenticating.value = true
  try {
    const challengeOptions = await requestPasskeyChallenge()
    if (!challengeOptions) {
      isAuthenticating.value = false
      return
    }
    const assertion = await authenticate(challengeOptions)
    await verifyPasskey(assertion)
  } catch (err) {
    console.error('Passkey authentication failed:', err)
    isAuthenticating.value = false
  }
}
</script>
