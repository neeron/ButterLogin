<template>
  <div>
    <button class="back-button" @click="goBack" id="btn-back-totp">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m15 18-6-6 6-6" />
      </svg>
      Back
    </button>

    <h1 class="login-heading">Double checking...</h1>

    <form @submit.prevent="handleSubmit" id="login-totp-form">
      <div class="form-group">
        <label class="form-label" for="totp-code">Authenticator code</label>
        <input
          id="totp-code"
          v-model="code"
          type="text"
          inputmode="numeric"
          pattern="[0-9]*"
          maxlength="6"
          class="form-input form-input--otp"
          placeholder="000000"
          autocomplete="one-time-code"
          autofocus
          required
          :disabled="loading"
          @input="handleInput"
        />
        <p class="form-hint">6-digit code from your authenticator app</p>
      </div>

      <button
        id="btn-verify-totp"
        type="submit"
        class="btn btn--primary"
        :disabled="loading || code.length !== 6"
      >
        <span v-if="loading" class="spinner"></span>
        <span v-else class="btn__text">Verify</span>
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
const { verifyTotp, loading, goBack } = useAuth()
const code = ref('')

function handleInput(event: Event) {
  const target = event.target as HTMLInputElement
  code.value = target.value.replace(/\D/g, '').slice(0, 6)
  if (code.value.length === 6) {
    handleSubmit()
  }
}

async function handleSubmit() {
  if (code.value.length === 6) {
    await verifyTotp(code.value)
  }
}
</script>
