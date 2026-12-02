<template>
  <div>
    <button class="back-button" @click="goBack" id="btn-back-password">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m15 18-6-6 6-6" />
      </svg>
      Back
    </button>

    <h1 class="login-heading">So close...</h1>

    <div class="user-badge" style="width: fit-content;">
      <span class="user-badge__avatar">{{ initials }}</span>
      <span>{{ displayName }}</span>
    </div>

    <form @submit.prevent="handleSubmit" id="login-password-form">
      <div class="form-group">
        <input
          id="password"
          v-model="password"
          :type="showPassword ? 'text' : 'password'"
          class="form-input"
          placeholder="Password"
          autocomplete="current-password"
          autofocus
          required
          :disabled="loading"
        />
      </div>

      <button
        id="btn-verify-password"
        type="submit"
        class="btn btn--primary"
        :disabled="loading || !password"
      >
        <span v-if="loading" class="spinner"></span>
        <span v-else class="btn__text">Sign in</span>
      </button>
    </form>
  </div>
</template>

<script setup lang="ts">
const { verifyPassword, loading, sessionState, goBack } = useAuth()
const password = ref('')
const showPassword = ref(false)

const displayName = computed(() => sessionState.value?.displayName || sessionState.value?.loginName || '')
const initials = computed(() => {
  const name = displayName.value
  if (!name) return '?'
  const parts = name.split(/[@.\s]/)
  return parts[0]?.[0]?.toUpperCase() || '?'
})

async function handleSubmit() {
  if (password.value) {
    await verifyPassword(password.value)
  }
}
</script>
