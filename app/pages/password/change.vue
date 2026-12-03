<template>
  <div class="login-layout">
    <div class="login-content">
      <div>
        <h1 class="login-heading mb-2">Change Password</h1>
        <p class="text-ink-muted text-sm mb-6">
          Enter your current password and a new password.
        </p>

        <form @submit.prevent="handleSubmit" class="flex flex-col gap-4">
          <!-- Error Alert -->
          <div v-if="errorMsg" class="alert-error">
            <span class="i-lucide-circle-alert size-4 mt-0.5" aria-hidden="true" />
            <span class="flex-1">{{ errorMsg }}</span>
          </div>

          <!-- Success Alert -->
          <div v-if="successMsg" class="alert-success">
            <span class="i-lucide-check size-4 mt-0.5" aria-hidden="true" />
            <span class="flex-1">{{ successMsg }}</span>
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

          <div class="flex gap-4 mt-6">
            <button
              type="button"
              class="btn-secondary flex-1"
              @click="navigateTo('/signedin')"
              :disabled="loading"
            >
              <span>{{ successMsg ? 'Back to account' : 'Cancel' }}</span>
            </button>
            <button
              v-if="!successMsg"
              type="submit"
              class="btn-primary flex-1"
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
