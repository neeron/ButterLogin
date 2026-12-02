<template>
  <div class="login-layout">
    <div class="login-content">
      <h1 class="login-heading">Logging out</h1>

      <div v-if="state === 'processing'" style="display: flex; align-items: center; gap: var(--space-3); color: var(--color-text-muted); font-size: var(--text-sm);">
        <span class="spinner"></span>
        <span>Please wait…</span>
      </div>

      <div v-else-if="state === 'error'" class="alert alert--error">
        <svg class="alert__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" x2="12" y1="8" y2="12" />
          <line x1="12" x2="12.01" y1="16" y2="16" />
        </svg>
        <span class="alert__text">{{ errorMessage }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
useHead({
  title: 'Logging out — ButterLogin',
})

const route = useRoute()
const state = ref<'processing' | 'error'>('processing')
const errorMessage = ref('')

onMounted(async () => {
  const logoutToken = route.query.logout_token as string | undefined
  const postLogoutRedirectFallback = route.query.post_logout_redirect as string | undefined

  try {
    // Ask the server to decode the logout token and give us the redirect URI
    const result = await $fetch<{ postLogoutRedirectUri: string | null }>('/api/logout/process', {
      method: 'POST',
      body: {
        logoutToken,
        postLogoutRedirectFallback,
      },
    })

    if (result.postLogoutRedirectUri) {
      if (result.postLogoutRedirectUri.startsWith('/') && !result.postLogoutRedirectUri.startsWith('//')) {
        await navigateTo(result.postLogoutRedirectUri)
      } else {
        // Redirect to the OIDC post-logout URI (e.g. back to the app that triggered logout)
        window.location.href = result.postLogoutRedirectUri
      }
    } else {
      // No external redirect — navigate to the done page.
      // navigateTo respects Nuxt's baseURL, so this resolves to
      // /ui/v2/login/logout/done (or whatever the base path is).
      await navigateTo('/logout/done')
    }
  } catch (err: any) {
    console.error('[logout page] Error processing logout:', err)
    errorMessage.value = err?.data?.message || 'Logout failed. Please close your browser to complete sign-out.'
    state.value = 'error'
  }
})
</script>
