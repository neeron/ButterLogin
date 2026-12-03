<template>
  <div>
    <button class="group back-button" @click="goBack" id="btn-back-methods">
      <span class="i-lucide-chevron-left size-[15px] transition-transform duration-140 group-hover:-translate-x-0.5" aria-hidden="true" />
      Back
    </button>

    <h1 class="login-heading">Prove it.</h1>

    <div class="user-badge mb-6">
      <span class="user-badge-avatar">{{ initials }}</span>
      <span>{{ displayName }}</span>
    </div>

    <div class="flex flex-col gap-2">
      <button
        v-if="hasPassword"
        class="group method-card"
        @click="selectMethod('password')"
        id="btn-method-password"
      >
        <div class="flex items-center justify-center size-9 shrink-0">
          <span class="i-lucide-lock size-5 text-ink" aria-hidden="true" />
        </div>
        <div class="flex-1 min-w-0">
          <div class="text-base font-semibold">Password</div>
          <div class="text-sm text-ink-muted mt-1">Sign in with your password</div>
        </div>
        <span class="i-lucide-chevron-right size-[18px] text-ink-muted transition-transform duration-140 group-hover:translate-x-[3px] group-hover:text-ink" aria-hidden="true" />
      </button>

      <button
        v-if="hasPasskey"
        class="group method-card"
        @click="selectMethod('passkey')"
        id="btn-method-passkey"
      >
        <div class="flex items-center justify-center size-9 shrink-0">
          <span class="i-lucide-key-round size-5 text-ink" aria-hidden="true" />
        </div>
        <div class="flex-1 min-w-0">
          <div class="text-base font-semibold">Passkey</div>
          <div class="text-sm text-ink-muted mt-1">Fingerprint, face, or security key</div>
        </div>
        <span class="i-lucide-chevron-right size-[18px] text-ink-muted transition-transform duration-140 group-hover:translate-x-[3px] group-hover:text-ink" aria-hidden="true" />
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
