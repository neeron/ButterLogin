<template>
  <div class="login-layout">
    <div class="login-content">
      <button type="button" class="back-button" @click="goToLogin" id="btn-back-reset">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to sign in
      </button>

      <!-- Policy disabled state -->
      <div v-if="policyDisabled">
        <h1 class="login-heading">Password reset unavailable</h1>
        <div class="alert alert--error">
          <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
          </svg>
          <span class="alert__text">Password reset is disabled by your organization policy.</span>
        </div>
        <button type="button" class="btn btn--primary" @click="goToLogin">
          Back to sign in
        </button>
      </div>

      <!-- Sent confirmation state -->
      <div v-else-if="sent">
        <div class="success-icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>

        <h1 class="login-heading" style="margin-bottom: var(--space-3);">Check your email</h1>
        <p style="color: var(--color-text-muted); font-size: var(--text-sm); margin-bottom: var(--space-6); line-height: var(--leading-relaxed);">
          If an account matches <strong v-if="loginName" style="color: var(--color-text);">{{ loginName }}</strong><span v-else>your details</span>, we&rsquo;ve sent a password reset link and verification code to its email address.
        </p>

        <div v-if="errorMsg" class="alert alert--error">
          <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
          </svg>
          <span class="alert__text">{{ errorMsg }}</span>
        </div>

        <div v-if="resentNotice" class="alert alert--success">
          <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
          <span class="alert__text">Reset email sent again.</span>
        </div>

        <button
          id="btn-enter-code"
          type="button"
          class="btn btn--primary"
          @click="goToSetPassword"
        >
          Enter code manually
        </button>

        <button
          id="btn-resend-reset"
          type="button"
          class="btn btn--secondary"
          :disabled="loading"
          @click="handleResend"
        >
          <span v-if="loading" class="spinner spinner--sm"></span>
          <span v-else>Resend email</span>
        </button>
      </div>

      <!-- Request reset form -->
      <div v-else>
        <h1 class="login-heading" style="margin-bottom: var(--space-3);">Reset password</h1>
        <p style="color: var(--color-text-muted); font-size: var(--text-sm); margin-bottom: var(--space-6); line-height: var(--leading-relaxed);">
          We&rsquo;ll send a password reset link and code to the email address on file.
        </p>

        <div v-if="errorMsg" class="alert alert--error">
          <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
          </svg>
          <span class="alert__text">{{ errorMsg }}</span>
        </div>

        <form @submit.prevent="handleSubmit" id="password-reset-form">
          <div v-if="hasPrefilledLogin && !editingLogin">
            <div class="user-badge" style="width: fit-content;">
              <span class="user-badge__avatar">{{ initials }}</span>
              <span>{{ loginName }}</span>
            </div>
            <div style="margin-bottom: var(--space-4);">
              <button
                type="button"
                class="btn btn--ghost"
                style="font-size: var(--text-xs);"
                @click="switchAccount"
              >
                Use a different account
              </button>
            </div>
          </div>

          <div v-else class="form-group">
            <label for="reset-login-name" class="form-label">Email or username</label>
            <input
              id="reset-login-name"
              v-model="loginName"
              type="text"
              class="form-input"
              placeholder="Email or username"
              autocomplete="username"
              autofocus
              required
              :disabled="loading"
            />
          </div>

          <button
            id="btn-send-reset"
            type="submit"
            class="btn btn--primary"
            :disabled="loading || (!loginName.trim() && !userId)"
          >
            <span v-if="loading" class="spinner"></span>
            <span v-else class="btn__text">Send reset link</span>
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
useHead({
  title: 'Reset Password — ButterLogin',
})

const route = useRoute()

const initialLoginName = typeof route.query.loginName === 'string' ? route.query.loginName : ''
const userId = ref(typeof route.query.userId === 'string' ? route.query.userId : '')
const loginName = ref(initialLoginName)
const hasPrefilledLogin = ref(Boolean(initialLoginName))
const editingLogin = ref(false)

const organization = computed(() => {
  const q = route.query.organization || route.query.orgId || route.query.orgID
  return typeof q === 'string' ? q : ''
})
const requestId = computed(() => {
  const q = route.query.requestId || route.query.authRequest
  return typeof q === 'string' ? q : ''
})
const samlRequest = computed(() => {
  return typeof route.query.samlRequest === 'string' ? route.query.samlRequest : ''
})

const loading = ref(false)
const sent = ref(false)
const resentNotice = ref(false)
const errorMsg = ref('')
const policyDisabled = ref(false)

const initials = computed(() => {
  const name = loginName.value
  if (!name) return '?'
  const parts = name.split(/[@.\s]/)
  return parts[0]?.[0]?.toUpperCase() || '?'
})

onMounted(async () => {
  try {
    const params: Record<string, string> = {}
    if (requestId.value) params.authRequest = requestId.value
    if (organization.value) params.organization = organization.value

    const res = await $fetch('/api/settings/login', { params }) as any
    const settings = res?.settings
    if (settings && (settings.allowUsernamePassword === false || settings.hidePasswordReset === true)) {
      policyDisabled.value = true
    }
  } catch (err) {
    console.warn('Failed to fetch login policy:', err)
  }
})

function switchAccount() {
  editingLogin.value = true
  userId.value = ''
  loginName.value = ''
}

async function submitResetRequest() {
  errorMsg.value = ''
  loading.value = true
  try {
    await $fetch('/api/user/password-reset', {
      method: 'POST',
      body: {
        userId: userId.value || undefined,
        loginName: loginName.value.trim() || undefined,
        organization: organization.value || undefined,
        requestId: requestId.value || undefined,
        samlRequest: samlRequest.value || undefined,
      },
    })
    sent.value = true
  } catch (err: any) {
    errorMsg.value = err?.data?.statusMessage || err?.statusMessage || 'Failed to request password reset.'
  } finally {
    loading.value = false
  }
}

async function handleSubmit() {
  resentNotice.value = false
  await submitResetRequest()
}

async function handleResend() {
  resentNotice.value = false
  await submitResetRequest()
  if (!errorMsg.value) {
    resentNotice.value = true
  }
}

function goToSetPassword() {
  const query: Record<string, string> = {}
  if (userId.value) query.userId = userId.value
  if (loginName.value.trim()) query.loginName = loginName.value.trim()
  if (organization.value) query.organization = organization.value
  if (requestId.value) query.requestId = requestId.value
  if (samlRequest.value) query.samlRequest = samlRequest.value
  navigateTo({ path: '/password/set', query })
}

function goToLogin() {
  const query: Record<string, string> = {}
  if (requestId.value) query.authRequest = requestId.value
  if (samlRequest.value) query.samlRequest = samlRequest.value
  if (organization.value) query.organization = organization.value
  if (loginName.value.trim()) query.loginName = loginName.value.trim()
  navigateTo({ path: '/login', query })
}
</script>
