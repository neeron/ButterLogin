<template>
  <div class="login-layout">
    <div class="login-content">
      <!-- Error Alert -->
      <div v-if="error" class="alert alert--error">
        <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" x2="12" y1="8" y2="12" />
          <line x1="12" x2="12.01" y1="16" y2="16" />
        </svg>
        <span class="alert__text">{{ error.message }}</span>
      </div>

      <!-- Auth Steps -->
      <Transition name="slide" mode="out-in">
        <LoginAccountPicker v-if="currentStep === 'account-picker'" key="account-picker" />
        <LoginUsername v-else-if="currentStep === 'username'" key="username" />
        <LoginMethodSelect v-else-if="currentStep === 'method-select'" key="method-select" />
        <LoginPassword v-else-if="currentStep === 'password'" key="password" />
        <LoginPasskey v-else-if="currentStep === 'passkey'" key="passkey" />
        <LoginTotp v-else-if="currentStep === 'totp'" key="totp" />
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
useHead({
  title: 'Login — ButterLogin',
  meta: [
    { name: 'description', content: 'Securely sign in to your account using password, passkey, or TOTP authentication.' },
  ],
})

const { currentStep, error, parseAuthRequest } = useAuth()

// Parse auth request from URL on mount
onMounted(() => {
  parseAuthRequest()
})
</script>
