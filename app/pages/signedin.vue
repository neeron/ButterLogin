<template>
  <div class="login-layout">
    <div class="login-content">
      <div>
        <div class="flex items-center gap-4 mb-8">
          <img v-if="userData?.type?.value?.profile?.avatarUrl" :src="userData.type.value.profile.avatarUrl" alt="Avatar" class="size-12 rounded-full object-cover" />
          <h1 class="login-heading mb-0 sm:whitespace-nowrap">Welcome back, {{ userData?.type?.value?.profile?.givenName || sessionState?.displayName || sessionState?.loginName }}</h1>
        </div>

        <div class="flex flex-wrap gap-2 mb-5">
          <span v-if="factors?.user" class="verified-badge">
            <span class="i-lucide-check size-[11px]" aria-hidden="true" />
            Identity
          </span>
          <span v-if="factors?.password" class="verified-badge">
            <span class="i-lucide-check size-[11px]" aria-hidden="true" />
            Password
          </span>
          <span v-if="factors?.webAuthN" class="verified-badge">
            <span class="i-lucide-check size-[11px]" aria-hidden="true" />
            Passkey
          </span>
          <span v-if="factors?.totp" class="verified-badge">
            <span class="i-lucide-check size-[11px]" aria-hidden="true" />
            TOTP
          </span>
          <button class="verified-badge-secondary" @click="navigateTo('/password/change')" title="Change Password">
            <span class="i-lucide-arrow-left-right size-[11px]" aria-hidden="true" />
            Password
          </button>
        </div>

        <PasskeyManager />
        <LinkedAccountsManager 
          :linkedIdps="linkedIdps" 
          @unlinked="(idpId) => linkedIdps = linkedIdps.filter(l => l.idpId !== idpId)" 
        />

        <div class="flex gap-4 mt-6">
          <button
            id="btn-switch-account"
            class="btn-secondary flex-1"
            @click="navigateTo('/login?prompt=select_account')"
          >
            <span>Switch account</span>
          </button>
          <button
            id="btn-sign-out"
            class="btn-secondary flex-1"
            @click="handleSignOut"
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
