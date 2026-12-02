<template>
  <div class="login-layout">
    <div class="login-content">
      <h1 class="login-heading">Logging out</h1>

      <div v-if="state === 'processing'" class="flex items-center gap-3 text-ink-muted text-sm">
        <span class="spinner"></span>
        <span>Please wait…</span>
      </div>

      <div v-else-if="state === 'error'" class="alert-error">
        <span class="i-lucide-circle-alert size-4 mt-0.5" aria-hidden="true" />
        <span class="flex-1">{{ errorMessage }}</span>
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
