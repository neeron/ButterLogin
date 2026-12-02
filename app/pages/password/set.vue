<template>
  <div class="login-layout">
    <div class="login-content">
      <button v-if="!success" type="button" class="back-button" @click="goToLogin" id="btn-back-set-password">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="m15 18-6-6 6-6" />
        </svg>
        Back to sign in
      </button>

      <!-- Success state -->
      <div v-if="success">
        <div class="success-icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>

        <h1 class="login-heading" style="margin-bottom: var(--space-3);">Password updated</h1>
        <p style="color: var(--color-text-muted); font-size: var(--text-sm); margin-bottom: var(--space-6); line-height: var(--leading-relaxed);">
          Your password has been updated. You can now sign in with your new password.
        </p>

        <button
          id="btn-continue-login"
          type="button"
          class="btn btn--primary"
          @click="goToLogin"
        >
          Continue to sign in
        </button>
      </div>

      <!-- Set password form -->
      <div v-else>
        <h1 class="login-heading" style="margin-bottom: var(--space-3);">Set new password</h1>
        <p style="color: var(--color-text-muted); font-size: var(--text-sm); margin-bottom: var(--space-6); line-height: var(--leading-relaxed);">
          {{ isInitial ? 'Create a password for your account.' : 'Enter the verification code from your email and choose a new password.' }}
        </p>

        <div v-if="loginName" class="user-badge" style="width: fit-content;">
          <span class="user-badge__avatar">{{ initials }}</span>
          <span>{{ loginName }}</span>
        </div>

        <div v-if="errorMsg" class="alert alert--error">
          <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" x2="12" y1="8" y2="12" />
            <line x1="12" x2="12.01" y1="16" y2="16" />
          </svg>
          <span class="alert__text">{{ errorMsg }}</span>
        </div>

        <form @submit.prevent="handleSubmit" id="password-set-form">
          <div v-if="!hasIdentityFromQuery" class="form-group">
            <label for="set-login-name" class="form-label">Email or username</label>
            <input
              id="set-login-name"
              v-model="loginName"
              type="text"
              class="form-input"
              placeholder="Email or username"
              autocomplete="username"
              required
              :disabled="loading"
            />
          </div>

          <div v-if="!isInitial" class="form-group">
            <label for="verification-code" class="form-label">Verification code</label>
            <input
              id="verification-code"
              v-model="code"
              type="text"
              class="form-input"
              placeholder="Verification code"
              autocomplete="one-time-code"
              required
              :disabled="loading"
            />
          </div>

          <div class="form-group">
            <label for="new-password" class="form-label">New password</label>
            <input
              id="new-password"
              v-model="newPassword"
              type="password"
              class="form-input"
              placeholder="New password"
              autocomplete="new-password"
              required
              :disabled="loading"
            />
            <PasswordComplexityChecklist :password="newPassword" :settings="complexitySettings" />
          </div>

          <div class="form-group">
            <label for="confirm-password" class="form-label">Confirm new password</label>
            <input
              id="confirm-password"
              v-model="confirmPassword"
              type="password"
              class="form-input"
              placeholder="Confirm new password"
              autocomplete="new-password"
              required
              :disabled="loading"
            />
            <p v-if="confirmPassword && newPassword !== confirmPassword" class="form-hint" style="color: var(--color-error);">
              Passwords do not match.
            </p>
          </div>

          <button
            id="btn-set-password"
            type="submit"
            class="btn btn--primary"
            :disabled="!canSubmit"
          >
            <span v-if="loading" class="spinner"></span>
            <span v-else class="btn__text">Set password</span>
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { PasswordComplexitySettings } from '~/types/auth'
import { evaluatePasswordComplexity } from '~/utils/password'

useHead({
  title: 'Set New Password — ButterLogin',
})

const route = useRoute()
const { sessionState, sessionCookie, currentStep, prefilledUsername } = useAuth()

const queryUserId = computed(() => {
  const q = route.query.userId || route.query.userID
  return typeof q === 'string' ? q : ''
})
const initialLoginName = typeof route.query.loginName === 'string' ? route.query.loginName : ''
const hasIdentityFromQuery = computed(() => Boolean(queryUserId.value || initialLoginName))

const loginName = ref(initialLoginName)
const code = ref(typeof route.query.code === 'string' ? route.query.code : '')
const isInitial = computed(() => route.query.initial === 'true')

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

const newPassword = ref('')
const confirmPassword = ref('')
const complexitySettings = ref<PasswordComplexitySettings | null>(null)
const loading = ref(false)
const success = ref(false)
const errorMsg = ref('')

const initials = computed(() => {
  const name = loginName.value
  if (!name) return '?'
  const parts = name.split(/[@.\s]/)
  return parts[0]?.[0]?.toUpperCase() || '?'
})

const complexityValid = computed(() => {
  return evaluatePasswordComplexity(newPassword.value, complexitySettings.value).isValid
})

const canSubmit = computed(() => {
  if (loading.value) return false
  if (!queryUserId.value && !loginName.value.trim()) return false
  if (!isInitial.value && !code.value.trim()) return false
  if (!complexityValid.value) return false
  if (newPassword.value !== confirmPassword.value) return false
  return true
})

onMounted(async () => {
  try {
    const params: Record<string, string> = {}
    if (requestId.value) params.authRequest = requestId.value
    if (organization.value) params.organization = organization.value

    const res = await $fetch('/api/settings/password-complexity', { params }) as any
    if (res?.settings) {
      complexitySettings.value = res.settings
    }
  } catch (err) {
    console.warn('Failed to load password complexity settings:', err)
  }
})

async function handleSubmit() {
  errorMsg.value = ''

  if (newPassword.value !== confirmPassword.value) {
    errorMsg.value = 'Passwords do not match.'
    return
  }

  loading.value = true
  try {
    await $fetch('/api/user/password-set', {
      method: 'POST',
      body: {
        userId: queryUserId.value || undefined,
        loginName: loginName.value.trim() || undefined,
        code: isInitial.value ? undefined : code.value.trim(),
        newPassword: newPassword.value,
        initial: isInitial.value,
        ...(isInitial.value && sessionCookie.value
          ? {
              sessionId: sessionCookie.value.sessionId,
              sessionToken: sessionCookie.value.sessionToken,
            }
          : {}),
      },
    })

    // Clear any unauthenticated partial session state before returning to /login
    if (
      !sessionState.value?.factors?.password &&
      !sessionState.value?.factors?.webAuthN &&
      !sessionState.value?.factors?.intent
    ) {
      sessionState.value = null
      sessionCookie.value = null
    }
    currentStep.value = 'username'
    if (loginName.value.trim()) {
      prefilledUsername.value = loginName.value.trim()
    }

    success.value = true
  } catch (err: any) {
    errorMsg.value = err?.data?.statusMessage || err?.statusMessage || 'Failed to update password. Please check your code and try again.'
  } finally {
    loading.value = false
  }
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
