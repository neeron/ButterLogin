<template>
  <div class="login-layout">
    <div class="login-content">
      <div>
        <div style="display: flex; align-items: center; gap: var(--space-4); margin-bottom: var(--space-8);">
          <img v-if="userData?.type?.value?.profile?.avatarUrl" :src="userData.type.value.profile.avatarUrl" alt="Avatar" style="width: 48px; height: 48px; border-radius: 50%; object-fit: cover;" />
          <h1 class="login-heading welcome-heading" style="margin-bottom: 0;">Welcome back, {{ userData?.type?.value?.profile?.givenName || sessionState?.displayName || sessionState?.loginName }}</h1>
        </div>

        <div class="verified-badges">
          <span v-if="factors?.user" class="verified-badge">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Identity
          </span>
          <span v-if="factors?.password" class="verified-badge">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Password
          </span>
          <span v-if="factors?.webAuthN" class="verified-badge">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Passkey
          </span>
          <span v-if="factors?.totp" class="verified-badge">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            TOTP
          </span>
          <button class="verified-badge secondary" @click="navigateTo('/password/change')" title="Change Password">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M8 3 4 7l4 4" />
              <path d="M4 7h16" />
              <path d="m16 21 4-4-4-4" />
              <path d="M20 17H4" />
            </svg>
            Password
          </button>
        </div>

        <PasskeyManager />
        <LinkedAccountsManager 
          :linkedIdps="linkedIdps" 
          @unlinked="(idpId) => linkedIdps = linkedIdps.filter(l => l.idpId !== idpId)" 
        />

        <div style="display: flex; gap: 1rem; margin-top: 1.5rem;">
          <button
            id="btn-switch-account"
            class="btn btn--secondary"
            @click="navigateTo('/login?prompt=select_account')"
            style="flex: 1;"
          >
            <span>Switch account</span>
          </button>
          <button
            id="btn-sign-out"
            class="btn btn--secondary"
            @click="handleSignOut"
            style="flex: 1;"
          >
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import PasskeyManager from '~/components/PasskeyManager.vue'
import LinkedAccountsManager from '~/components/LinkedAccountsManager.vue'

useHead({
  title: 'Signed In — ButterLogin',
})

const { sessionState, sessionCookie, hasVerifiedAuthFactor, reset, activeIdps, fetchActiveIdps, removeKnownSession, upsertKnownSession } = useAuth()
const factors = computed(() => sessionState.value?.factors)
const linkedIdps = ref<any[]>([])
const userData = ref<any>(null)

onMounted(async () => {
  if (!sessionCookie.value?.sessionId && !sessionState.value?.sessionId) {
    return navigateTo('/login')
  }

  if (activeIdps.value.length === 0) {
    await fetchActiveIdps()
  }

  const sessionId = sessionState.value?.sessionId || sessionCookie.value?.sessionId
  const sessionToken = sessionState.value?.sessionToken || sessionCookie.value?.sessionToken

  if (sessionId && sessionToken) {
    try {
      const res = await $fetch('/api/session/current', {
        method: 'POST',
        body: { sessionId, sessionToken }
      }) as any
      
      if (!hasVerifiedAuthFactor(res.session?.factors)) {
        sessionState.value = null
        if (sessionCookie.value?.sessionId === sessionId) {
          sessionCookie.value = null
        }
        return navigateTo('/login')
      }

      if (!sessionState.value) {
        sessionState.value = {
          sessionId,
          sessionToken,
          loginName: res.session?.factors?.user?.loginName || '',
          userId: res.session?.factors?.user?.id,
          displayName: res.session?.factors?.user?.displayName || '',
          factors: res.session?.factors,
        }
        upsertKnownSession(sessionState.value)
      } else if (res.session) {
        sessionState.value.factors = res.session.factors
        upsertKnownSession(sessionState.value)
      }
      
      if (res.linkedIdps) {
        linkedIdps.value = res.linkedIdps
      }
      if (res.userData) {
        userData.value = res.userData
      }
    } catch (err) {
      console.error('Failed to restore session', err)
    }
  }
})

async function handleSignOut() {
  if (sessionState.value) {
    const sessionId = sessionState.value.sessionId
    try {
      await $fetch('/api/session/logout', {
        method: 'POST',
        body: {
          sessionId,
          sessionToken: sessionState.value.sessionToken,
        },
      })
    } catch {
      // Ignore logout errors
    }
    removeKnownSession(sessionId)
  }
  reset()
  navigateTo('/login')
}
</script>

<style scoped>
@media (min-width: 640px) {
  .welcome-heading {
    white-space: nowrap;
  }
}
</style>
