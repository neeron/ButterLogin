<template>
  <div class="account-picker">
    <div style="margin-bottom: var(--space-6);">
      <h2 class="login-heading">Choose an account</h2>
      <p class="step-heading" style="margin-top: calc(-1 * var(--space-6)); color: var(--color-text-muted); font-weight: 500;">to continue to {{ appName }}</p>
    </div>

    <div class="accounts-list">
      <div
        v-for="(session, index) in knownSessionsCookie"
        :key="session.sessionId"
        class="account-item"
        :class="{ 'account-item--disabled': loading }"
        :style="index > 0 ? 'border-top: 1px solid var(--color-border);' : ''"
      >
        <button
          type="button"
          class="account-item__main"
          :disabled="loading"
          @click="selectAccount(session)"
        >
          <div class="account-item__avatar">
            <svg v-if="!session.avatarUrl" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="24" height="24">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <img v-else :src="session.avatarUrl" alt="Avatar" class="avatar-img" />
          </div>
          <div class="account-item__info">
            <span class="account-item__name">{{ session.displayName || session.loginName }}</span>
            <span class="account-item__email" v-if="session.displayName">{{ session.loginName }}</span>
            <span class="account-item__status" v-if="!session.sessionToken" style="font-size: var(--text-xs); color: var(--color-error); margin-top: 2px;">Signed out</span>
          </div>
        </button>
        <div class="account-item__actions">
          <span v-if="loading && selectingSessionId === session.sessionId" class="spinner spinner--sm"></span>
          <button
            v-else-if="session.sessionToken"
            type="button"
            class="btn-icon"
            :disabled="loading"
            @click="signOutAccount(session.sessionId, session.sessionToken)"
            title="Sign out"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
          <button
            v-else
            type="button"
            class="btn-icon"
            :disabled="loading"
            @click="removeAccount(session.sessionId)"
            title="Remove account"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      </div>

      <button
        type="button"
        class="account-item add-account-item"
        :disabled="loading"
        @click="addAnotherAccount"
        :style="knownSessionsCookie && knownSessionsCookie.length > 0 ? 'border-top: 1px solid var(--color-border);' : ''"
      >
        <div class="account-item__avatar add-icon">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="20" height="20">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
            <line x1="20" y1="8" x2="20" y2="14" />
            <line x1="23" y1="11" x2="17" y2="11" />
          </svg>
        </div>
        <div class="account-item__info">
          <span class="account-item__name" style="font-weight: 500;">Use another account</span>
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

<style scoped>
.accounts-list {
  display: flex;
  flex-direction: column;
  border-radius: var(--radius-lg);
  border: 1px solid var(--color-border);
  background: var(--color-bg);
  overflow: hidden;
}

.account-item {
  display: flex;
  align-items: center;
  width: 100%;
  background: transparent;
  border: none;
  transition: background-color var(--transition-fast), opacity var(--transition-fast);
  text-align: left;
}

.account-item--disabled {
  opacity: 0.6;
}

.add-account-item {
  padding: var(--space-4) var(--space-4);
  cursor: pointer;
}

.add-account-item:disabled {
  opacity: 0.6;
  cursor: wait;
}

.account-item:hover:not(.account-item--disabled) {
  background-color: var(--color-bg-secondary);
}

.account-item__main {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  padding: var(--space-4) var(--space-4);
  background: transparent;
  border: none;
  cursor: pointer;
  text-align: left;
}

.account-item__main:disabled {
  cursor: wait;
}

.account-item__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background-color: var(--color-bg-secondary);
  color: var(--color-text-muted);
  flex-shrink: 0;
  overflow: hidden;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.add-icon {
  background-color: transparent;
  border: 1px dashed var(--color-border);
}

.account-item__info {
  display: flex;
  flex-direction: column;
  margin-left: var(--space-4);
  flex: 1;
  min-width: 0;
}

.account-item__name {
  font-weight: 600;
  font-size: var(--text-base);
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-item__email {
  font-size: var(--text-sm);
  color: var(--color-text-muted);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.account-item__chevron {
  color: var(--color-text-muted);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.5;
  transition: opacity var(--transition-fast);
}

.account-item:hover .account-item__chevron {
  opacity: 1;
}

.account-item__actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding-right: var(--space-4);
}

.btn-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: var(--radius-full);
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  opacity: 0.5;
  transition: all var(--transition-fast);
}

.btn-icon:hover {
  background-color: var(--color-bg-secondary);
  color: var(--color-text);
  opacity: 1;
}

.account-item:hover .btn-icon {
  opacity: 1;
}

.divider {
  height: 1px;
  background-color: var(--color-border);
  width: 100%;
}
</style>
