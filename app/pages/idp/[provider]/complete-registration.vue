<template>
  <div class="login-layout">
    <div class="login-content">
      <h1 class="login-heading">Complete Registration</h1>

      <div v-if="error" class="alert alert--error mt-4 mb-4">
        {{ error.message }}
      </div>

      <form @submit.prevent="handleSubmit">
        <div class="form-group">
          <label for="firstName" class="form-label">First Name</label>
          <input id="firstName" v-model="form.givenName" type="text" class="form-input" required :disabled="loading" />
        </div>

        <div class="form-group mt-4">
          <label for="lastName" class="form-label">Last Name</label>
          <input id="lastName" v-model="form.familyName" type="text" class="form-input" required :disabled="loading" />
        </div>

        <div class="form-group mt-4">
          <label for="email" class="form-label">Email</label>
          <input id="email" v-model="form.email" type="email" class="form-input" required :disabled="loading" />
        </div>

        <div class="mt-6 flex-between">
          <button type="button" class="btn btn--secondary" @click="goBackToLogin" :disabled="loading">Cancel</button>
          <button type="submit" class="btn btn--primary" :disabled="loading">
            <span v-if="loading" class="spinner"></span>
            <span v-else class="btn__text">Complete</span>
          </button>
        </div>
      </form>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const { sessionState, authRequestId, samlRequestId, navigateAfterIdpSession } = useAuth()
const loading = ref(false)
const error = ref<{message: string} | null>(null)

const form = ref({
  givenName: '',
  familyName: '',
  email: '',
})

onMounted(() => {
  form.value.givenName = (route.query.givenName as string) || ''
  form.value.familyName = (route.query.familyName as string) || ''
  form.value.email = (route.query.email as string) || ''
})

async function handleSubmit() {
  loading.value = true
  error.value = null

  try {
    const result = await $fetch('/api/session/idp-register', {
      method: 'POST',
      body: {
        id: route.query.id,
        token: route.query.token,
        idpId: route.query.idpId,
        idpUserId: route.query.idpUserId,
        idpUserName: route.query.idpUserName,
        givenName: form.value.givenName,
        familyName: form.value.familyName,
        email: form.value.email,
        organization: route.query.organization,
      }
    }) as any

    if (result.redirect === 'session') {
      sessionState.value = {
        sessionId: result.sessionId,
        sessionToken: result.sessionToken,
        loginName: result.session?.factors?.user?.loginName || '',
        userId: result.session?.factors?.user?.id,
        displayName: result.session?.factors?.user?.displayName || '',
        factors: result.session?.factors,
      }

      if (route.query.authRequest) authRequestId.value = route.query.authRequest as string
      if (route.query.samlRequest) samlRequestId.value = route.query.samlRequest as string

      // Route to the correct MFA step, or finalize if no second factor is needed
      const cleanQuery = { ...route.query } as Record<string, any>
      delete cleanQuery.id
      delete cleanQuery.token
      await navigateAfterIdpSession(cleanQuery)
    }
  } catch (err: any) {
    error.value = {
      message: err?.data?.statusMessage || err?.statusMessage || 'Registration failed.',
    }
  } finally {
    loading.value = false
  }
}

function goBackToLogin() {
  navigateTo('/login')
}
</script>

<style scoped>
.mt-4 { margin-top: 1rem; }
.mt-6 { margin-top: 1.5rem; }
.mb-4 { margin-bottom: 1rem; }
.flex-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.form-label {
  display: block;
  margin-bottom: 0.5rem;
  font-weight: 500;
  color: var(--text);
}
</style>
