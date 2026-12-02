<template>
  <div class="login-layout">
    <div class="login-content">
      <div>
        <h1 class="login-heading" style="margin-bottom: var(--space-2);">Change Password</h1>
        <p style="color: var(--color-text-muted); font-size: var(--text-sm); margin-bottom: var(--space-6);">
          Enter your current password and a new password.
        </p>

        <form @submit.prevent="handleSubmit" style="display: flex; flex-direction: column; gap: var(--space-4);">
          <!-- Error Alert -->
          <div v-if="errorMsg" class="alert alert--error">
            <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" x2="12" y1="8" y2="12" />
              <line x1="12" x2="12.01" y1="16" y2="16" />
            </svg>
            <span class="alert__text">{{ errorMsg }}</span>
          </div>

          <!-- Success Alert -->
          <div v-if="successMsg" class="alert alert--success" style="background: rgba(26, 138, 96, 0.1); color: var(--color-success); border-color: var(--color-success);">
            <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            <span class="alert__text">{{ successMsg }}</span>
          </div>

          <div class="form-group">
            <label for="currentPassword" class="form-label">Current password</label>
            <input 
              id="currentPassword" 
              type="password" 
              v-model="currentPassword" 
              class="form-input" 
              required
              :disabled="loading || !!successMsg"
            />
          </div>

          <div class="form-group">
            <label for="newPassword" class="form-label">New password</label>
            <input 
              id="newPassword" 
              type="password" 
              v-model="newPassword" 
              class="form-input" 
              required
              :disabled="loading || !!successMsg"
            />
          </div>
          
          <div class="form-group">
            <label for="confirmPassword" class="form-label">Confirm new password</label>
            <input 
              id="confirmPassword" 
              type="password" 
              v-model="confirmPassword" 
              class="form-input" 
              required
              :disabled="loading || !!successMsg"
            />
          </div>

          <div style="display: flex; gap: 1rem; margin-top: 1.5rem;">
            <button
              type="button"
              class="btn btn--secondary"
              @click="navigateTo('/signedin')"
              style="flex: 1;"
              :disabled="loading"
            >
              <span>{{ successMsg ? 'Back to account' : 'Cancel' }}</span>
            </button>
            <button
              v-if="!successMsg"
              type="submit"
              class="btn btn--primary"
              style="flex: 1;"
              :disabled="loading || !currentPassword || !newPassword || newPassword !== confirmPassword"
            >
              <span v-if="loading">Saving...</span>
              <span v-else>Change Password</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

useHead({
  title: 'Change Password — ButterLogin',
})

const { sessionState, sessionCookie } = useAuth()
const errorMsg = ref('')
const successMsg = ref('')
const loading = ref(false)

const currentPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')

onMounted(() => {
  if (!sessionCookie.value?.sessionId && !sessionState.value?.sessionId) {
    navigateTo('/login')
  }
})

async function handleSubmit() {
  errorMsg.value = ''
  
  if (newPassword.value !== confirmPassword.value) {
    errorMsg.value = 'New passwords do not match.'
    return
  }

  const userId = sessionState.value?.userId || sessionState.value?.factors?.user?.id
  
  if (!userId) {
    errorMsg.value = 'User ID not found in session.'
    return
  }

  loading.value = true
  try {
    await $fetch('/api/user/password-change', {
      method: 'POST',
      body: { 
        userId, 
        currentPassword: currentPassword.value, 
        newPassword: newPassword.value 
      }
    })
    
    successMsg.value = 'Password changed successfully.'
    currentPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
  } catch (err: any) {
    console.error('Failed to change password:', err)
    errorMsg.value = err.data?.statusMessage || err.message || 'An error occurred while changing your password.'
  } finally {
    loading.value = false
  }
}
</script>
