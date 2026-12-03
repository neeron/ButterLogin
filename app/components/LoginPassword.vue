<template>
  <div>
    <button class="group back-button" @click="goBack" id="btn-back-password">
      <span class="i-lucide-chevron-left size-[15px] transition-transform duration-140 group-hover:-translate-x-0.5" aria-hidden="true" />
      Back
    </button>

    <h1 class="login-heading">So close...</h1>

    <div class="user-badge">
      <span class="user-badge-avatar">{{ initials }}</span>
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
        class="btn-primary"
        :disabled="loading || !password"
      >
        <span v-if="loading" class="spinner"></span>
        <span v-else>Sign in</span>
      </button>

      <div v-if="canResetPassword" class="mt-4">
        <button
          id="btn-forgot-password"
          type="button"
          class="btn-ghost"
          :disabled="loading"
          @click="goToPasswordReset"
        >
          Forgot password?
        </button>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
const {
  verifyPassword,
  loading,
  sessionState,
  sessionCookie,
  currentStep,
  prefilledUsername,
  authRequestId,
  samlRequestId,
  loginSettings,
  fetchLoginSettings,
  goBack,
} = useAuth()
const route = useRoute()
const password = ref('')
const showPassword = ref(false)

onMounted(() => {
  fetchLoginSettings()
})

const canResetPassword = computed(() => {
  return loginSettings.value?.allowUsernamePassword !== false && loginSettings.value?.hidePasswordReset !== true
})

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

function goToPasswordReset() {
  const loginName = sessionState.value?.loginName || ''
  const userId = sessionState.value?.userId || sessionState.value?.factors?.user?.id || ''

  const query: Record<string, string> = {}
  if (loginName) query.loginName = loginName
  if (userId) query.userId = userId
  if (authRequestId.value) query.requestId = authRequestId.value
  if (samlRequestId.value) query.samlRequest = samlRequestId.value
  if (typeof route.query.organization === 'string' && route.query.organization) {
    query.organization = route.query.organization
  }

  // Clear unauthenticated partial session so returning to /login starts cleanly
  if (sessionCookie.value?.sessionId === sessionState.value?.sessionId) {
    sessionCookie.value = null
  }
  sessionState.value = null
  currentStep.value = 'username'
  prefilledUsername.value = loginName

  navigateTo({ path: '/password', query })
}
</script>
