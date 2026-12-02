<template>
  <div>
    <button class="group back-button" @click="goBack" id="btn-back-passkey">
      <span class="i-lucide-chevron-left size-[15px] transition-transform duration-140 group-hover:-translate-x-0.5" aria-hidden="true" />
      Back
    </button>

    <h1 class="login-heading">Fancy pants.</h1>

    <div class="text-left py-2">
      <p class="text-sm text-ink-muted mb-6 leading-relaxed">
        {{ isAuthenticating
          ? 'Follow the prompts from your browser or device.'
          : 'Sign in with your fingerprint, face, or security key.'
        }}
      </p>

      <div v-if="loading" class="mb-4">
        <span class="spinner-lg"></span>
      </div>

      <button
        v-if="!isAuthenticating"
        id="btn-start-passkey"
        class="btn-primary"
        :disabled="loading || !webauthnSupported"
        @click="startPasskey"
      >
        <span class="i-lucide-key-round size-[18px]" aria-hidden="true" />
        <span>Use Passkey</span>
      </button>

      <p v-if="!webauthnSupported" class="form-hint mt-3">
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
