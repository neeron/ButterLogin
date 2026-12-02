<template>
  <div class="login-layout">
    <div class="login-content">
      <!-- Error Alert -->
      <div v-if="error" class="alert-error">
        <span class="i-lucide-circle-alert size-4 mt-0.5" aria-hidden="true" />
        <span class="flex-1">{{ error.message }}</span>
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
