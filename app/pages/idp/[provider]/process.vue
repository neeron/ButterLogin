<template>
  <div class="login-layout">
    <div class="login-content">
      <h1 class="login-heading">Processing Login...</h1>
      
      <div v-if="loading" class="flex-center">
        <div class="spinner spinner--large"></div>
        <p class="mt-4 text-center">Please wait while we complete your sign in.</p>
      </div>

      <div v-if="error" class="alert alert--error mt-4">
        {{ error.message }}
        <div class="mt-4 text-center">
          <button class="btn btn--secondary" @click="goBackToLogin">Return to Login</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const route = useRoute()
const { sessionState, sessionCookie, authRequestId, samlRequestId, navigateAfterIdpSession } = useAuth()
const loading = ref(true)
const error = ref<{message: string} | null>(null)

onMounted(async () => {
  const { id, token, organization, authRequest, linkToSessionId } = route.query
  const provider = route.params.provider as string || 'generic'

  if (!id || !token) {
    error.value = { message: 'Missing required IDP callback parameters.' }
    loading.value = false
    return
  }

  try {
    const result = await $fetch('/api/session/idp-process', {
      method: 'POST',
      body: {
        id,
        token,
        provider,
        organization,
        requestId: authRequest,
        sessionId: linkToSessionId
      }
    }) as any

    if (result.redirect === 'session') {
      // Session created successfully!
      sessionState.value = {
        sessionId: result.sessionId,
        sessionToken: result.sessionToken,
        loginName: result.session?.factors?.user?.loginName || '',
        userId: result.session?.factors?.user?.id,
        displayName: result.session?.factors?.user?.displayName || '',
        factors: result.session?.factors,
      }
      sessionCookie.value = { sessionId: result.sessionId, sessionToken: result.sessionToken }

      if (authRequest) authRequestId.value = authRequest as string
      if (route.query.samlRequest) samlRequestId.value = route.query.samlRequest as string

      const cleanQuery = { ...route.query } as Record<string, any>
      delete cleanQuery.id
      delete cleanQuery.token
      delete cleanQuery.linkToSessionId
      await navigateAfterIdpSession(cleanQuery)
    } else if (result.redirect === 'complete-registration') {
      const intentData = result.intentData
      const prefillQuery = {
        ...route.query,
        idpId: intentData?.idpInformation?.idpId,
        idpUserId: intentData?.idpInformation?.userId,
        idpUserName: intentData?.idpInformation?.userName,
        givenName: intentData?.addHumanUser?.profile?.givenName,
        familyName: intentData?.addHumanUser?.profile?.familyName,
        email: intentData?.addHumanUser?.email?.email,
      }
      navigateTo({ path: `/idp/${provider}/complete-registration`, query: prefillQuery })
    } else if (result.redirect === 'account-not-found') {
      navigateTo({ path: `/idp/${provider}/account-not-found`, query: route.query })
    } else {
      error.value = { message: 'Unexpected response from authentication provider.' }
    }
  } catch (err: any) {
    error.value = {
      message: err?.data?.statusMessage || err?.statusMessage || 'IDP Login failed.',
    }
  } finally {
    loading.value = false
  }
})

function goBackToLogin() {
  const query = { ...route.query }
  delete query.id
  delete query.token
  navigateTo({ path: '/login', query })
}
</script>

<style scoped>
.flex-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem 0;
}
.spinner--large {
  width: 3rem;
  height: 3rem;
  border-width: 4px;
}
.mt-4 {
  margin-top: 1rem;
}
.text-center {
  text-align: center;
}
</style>
