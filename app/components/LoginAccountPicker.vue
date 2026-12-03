<template>
  <div>
    <div class="mb-6">
      <h2 class="login-heading">Choose an account</h2>
      <p class="step-heading -mt-6 text-ink-muted font-medium">to continue to {{ appName }}</p>
    </div>

    <div class="flex flex-col rounded-lg border border-solid border-line bg-surface overflow-hidden divide-y divide-line">
      <div
        v-for="session in knownSessionsCookie"
        :key="session.sessionId"
        class="group flex items-center w-full bg-transparent border-0 transition-[background-color,opacity] duration-140 text-left"
        :class="loading ? 'opacity-60' : 'hover:bg-subtle'"
      >
        <button
          type="button"
          class="flex items-center flex-1 min-w-0 p-4 bg-transparent border-0 cursor-pointer text-left disabled:cursor-wait"
          :disabled="loading"
          @click="selectAccount(session)"
        >
          <div class="flex items-center justify-center size-10 rounded-full bg-subtle text-ink-muted shrink-0 overflow-hidden">
            <span v-if="!session.avatarUrl" class="i-lucide-user size-6" aria-hidden="true" />
            <img v-else :src="session.avatarUrl" alt="Avatar" class="size-full object-cover" />
          </div>
          <div class="flex flex-col ml-4 flex-1 min-w-0">
            <span class="font-semibold text-base text-ink truncate">{{ session.displayName || session.loginName }}</span>
            <span class="text-sm text-ink-muted mt-0.5 truncate" v-if="session.displayName">{{ session.loginName }}</span>
            <span class="text-xs text-error mt-0.5" v-if="!session.sessionToken">Signed out</span>
          </div>
        </button>
        <div class="flex items-center gap-2 pr-4">
          <span v-if="loading && selectingSessionId === session.sessionId" class="spinner-sm"></span>
          <button
            v-else-if="session.sessionToken"
            type="button"
            class="flex items-center justify-center size-8 rounded-full border-0 bg-transparent text-ink-muted cursor-pointer opacity-50 transition-all duration-140 group-hover:opacity-100 hover:bg-subtle hover:text-ink hover:opacity-100"
            :disabled="loading"
            @click="signOutAccount(session.sessionId, session.sessionToken)"
            title="Sign out"
          >
            <span class="i-lucide-log-out size-4" aria-hidden="true" />
          </button>
          <button
            v-else
            type="button"
            class="flex items-center justify-center size-8 rounded-full border-0 bg-transparent text-ink-muted cursor-pointer opacity-50 transition-all duration-140 group-hover:opacity-100 hover:bg-subtle hover:text-ink hover:opacity-100"
            :disabled="loading"
            @click="removeAccount(session.sessionId)"
            title="Remove account"
          >
            <span class="i-lucide-x size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <button
        type="button"
        class="flex items-center w-full p-4 bg-transparent border-0 transition-[background-color,opacity] duration-140 text-left cursor-pointer hover:bg-subtle disabled:opacity-60 disabled:cursor-wait"
        :disabled="loading"
        @click="addAnotherAccount"
      >
        <div class="flex items-center justify-center size-10 rounded-full bg-transparent border border-dashed border-line text-ink-muted shrink-0">
          <span class="i-lucide-user-plus size-5" aria-hidden="true" />
        </div>
        <div class="flex flex-col ml-4 flex-1 min-w-0">
          <span class="font-medium text-base text-ink truncate">Use another account</span>
        </div>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { KnownSession } from '~/types/auth'

const { sessionState, sessionCookie, knownSessionsCookie, currentStep, loading, selectKnownSession, invalidateKnownSession, removeKnownSession } = useAuth()
const appName = 'the application' // Ideally, we fetch this from Zitadel settings
const selectingSessionId = ref<string | null>(null)

async function selectAccount(session: KnownSession) {
  if (loading.value) return
  selectingSessionId.value = session.sessionId
  try {
    await selectKnownSession(session)
  } finally {
    selectingSessionId.value = null
  }
}

async function signOutAccount(sessionId: string, sessionToken: string) {
  try {
    await $fetch('/api/session/logout', {
      method: 'POST',
      body: { sessionId, sessionToken },
    })
  } catch {
    // Ignore error
  }
  if (sessionState.value?.sessionId === sessionId) {
    sessionState.value = null
  }
  if (sessionCookie.value?.sessionId === sessionId) {
    sessionCookie.value = null
  }
  invalidateKnownSession(sessionId)
}

function removeAccount(sessionId: string) {
  if (sessionState.value?.sessionId === sessionId) {
    sessionState.value = null
  }
  if (sessionCookie.value?.sessionId === sessionId) {
    sessionCookie.value = null
  }
  removeKnownSession(sessionId)
  if (!knownSessionsCookie.value || knownSessionsCookie.value.length === 0) {
    currentStep.value = 'username'
  }
}

function addAnotherAccount() {
  // Do not clear the session cookie, so that the user is not signed out
  sessionState.value = null
  currentStep.value = 'username'
}
</script>
