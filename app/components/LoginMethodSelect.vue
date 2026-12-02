<template>
  <div>
    <button class="back-button" @click="goBack" id="btn-back-methods">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="m15 18-6-6 6-6" />
      </svg>
      Back
    </button>

    <h1 class="login-heading">Prove it.</h1>

    <div class="user-badge" style="width: fit-content; margin-bottom: var(--space-6);">
      <span class="user-badge__avatar">{{ initials }}</span>
      <span>{{ displayName }}</span>
    </div>

    <div class="method-list">
      <button
        v-if="hasPassword"
        class="method-card"
        @click="selectMethod('password')"
        id="btn-method-password"
      >
        <div class="method-card__icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <div class="method-card__info">
          <div class="method-card__title">Password</div>
          <div class="method-card__desc">Sign in with your password</div>
        </div>
        <div class="method-card__arrow">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </div>
      </button>

      <button
        v-if="hasPasskey"
        class="method-card"
        @click="selectMethod('passkey')"
        id="btn-method-passkey"
      >
        <div class="method-card__icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z" />
            <circle cx="16.5" cy="7.5" r=".5" fill="currentColor" />
          </svg>
        </div>
        <div class="method-card__info">
          <div class="method-card__title">Passkey</div>
          <div class="method-card__desc">Fingerprint, face, or security key</div>
        </div>
        <div class="method-card__arrow">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </div>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { AuthStep } from '~/types/auth'

const { sessionState, availableMethods, selectMethod, goBack } = useAuth()

const displayName = computed(() => sessionState.value?.displayName || sessionState.value?.loginName || '')
const initials = computed(() => {
  const name = displayName.value
  if (!name) return '?'
  const parts = name.split(/[@.\s]/)
  return parts[0]?.[0]?.toUpperCase() || '?'
})

const hasPassword = computed(() =>
  availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_PASSWORD')
)
const hasPasskey = computed(() =>
  availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_PASSKEY')
)
</script>
