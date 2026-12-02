<template>
  <div v-if="webAuthnSupported" class="linked-accounts" style="margin-top: 1.5rem;">
    <h3 style="font-size: var(--text-sm); font-weight: 600; color: var(--color-text); margin-bottom: var(--space-3);">Passkeys</h3>
    <div class="session-info">
      <div v-for="passkey in passkeys" :key="passkey.id" class="session-info__row" style="align-items: center;">
        <span class="session-info__label">{{ passkey.name || 'Passkey' }}</span>
        <div class="session-info__value" style="display: flex; justify-content: flex-end;">
          <span
            class="linked-username-btn"
            :class="{ 'is-unlinking': removingPasskey === passkey.id }"
            @click="removingPasskey !== passkey.id && removePasskey(passkey.id)"
            title="Click to remove"
          >
            {{ removingPasskey === passkey.id ? 'Removing...' : 'Remove' }}
          </span>
        </div>
      </div>
      <!-- Register Passkey Row -->
      <div class="session-info__row" style="align-items: center; min-height: 28px;">
        <span class="session-info__label">New passkey</span>
        <div class="session-info__value" style="display: flex; justify-content: flex-end; align-items: center; gap: 0.5rem; flex: 1;">
          <template v-if="!showPasskeyInput">
            <span class="link-account-btn" @click="showPasskeyInput = true">Register</span>
          </template>
          <template v-else>
            <div class="passkey-input-container">
              <input 
                v-model="newPasskeyName"
                ref="passkeyInputRef"
                type="text" 
                placeholder="Name (e.g. MacBook)"
                class="form-input passkey-input"
                @keyup.enter="newPasskeyName.trim() && !registeringPasskey && startPasskeyRegistration()"
              />
              <button 
                class="icon-btn passkey-submit-btn" 
                :disabled="!newPasskeyName.trim() || registeringPasskey"
                @click="newPasskeyName.trim() && !registeringPasskey && startPasskeyRegistration()"
                title="Confirm"
              >
                <svg v-if="!registeringPasskey" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
                <span v-else style="font-size: 12px;">...</span>
              </button>
              <button 
                class="icon-btn passkey-cancel-btn"
                v-if="!registeringPasskey"
                @click="showPasskeyInput = false; newPasskeyName = ''"
                title="Cancel"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="16" height="16">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const { sessionState } = useAuth()
const { isSupported: webAuthnSupported, register: registerWebAuthn } = useWebAuthn()
const passkeys = ref<any[]>([])
const registeringPasskey = ref(false)
const removingPasskey = ref<string | null>(null)
const newPasskeyName = ref('')
const showPasskeyInput = ref(false)
const passkeyInputRef = ref<HTMLInputElement | null>(null)

watch(showPasskeyInput, (val) => {
  if (val) {
    nextTick(() => {
      passkeyInputRef.value?.focus()
    })
  }
})

async function fetchPasskeys() {
  if (!sessionState.value?.userId) return
  try {
    const res = await $fetch('/api/user/passkeys', {
      params: { userId: sessionState.value.userId }
    }) as any
    if (res?.result) {
      passkeys.value = res.result
    }
  } catch (err) {
    console.error('Failed to fetch passkeys', err)
  }
}

async function startPasskeyRegistration() {
  if (!sessionState.value?.userId) return
  registeringPasskey.value = true
  try {
    const challengeRes = await $fetch('/api/user/passkey-register', {
      method: 'POST',
      body: { userId: sessionState.value.userId }
    }) as any
    
    const credential = await registerWebAuthn(challengeRes.publicKeyCredentialCreationOptions)
    const finalName = newPasskeyName.value.trim() || ('Passkey ' + new Date().toLocaleDateString())
    
    await $fetch('/api/user/passkey-register-verify', {
      method: 'POST',
      body: {
        userId: sessionState.value.userId,
        passkeyId: challengeRes.passkeyId,
        passkeyName: finalName,
        publicKeyCredential: credential,
      }
    })
    
    await fetchPasskeys()
    newPasskeyName.value = ''
    showPasskeyInput.value = false
  } catch (err: any) {
    console.error('Passkey registration failed', err)
    alert(err?.message || 'Failed to register passkey. Please try again.')
  } finally {
    registeringPasskey.value = false
  }
}

async function removePasskey(passkeyId: string) {
  if (!sessionState.value?.userId) return
  removingPasskey.value = passkeyId
  try {
    await $fetch('/api/user/passkey-remove', {
      method: 'POST',
      body: { userId: sessionState.value.userId, passkeyId }
    })
    passkeys.value = passkeys.value.filter(p => p.id !== passkeyId)
  } catch (err) {
    console.error('Failed to remove passkey', err)
    alert('Failed to remove passkey. Please try again.')
  } finally {
    removingPasskey.value = null
  }
}

onMounted(() => {
  if (webAuthnSupported.value) {
    fetchPasskeys()
  }
})
</script>

<style scoped>
.linked-username-btn {
  cursor: pointer;
  transition: text-decoration-color var(--transition-normal), color var(--transition-normal);
  text-decoration: line-through;
  text-decoration-color: transparent;
  user-select: none;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  flex: 1;
}
.linked-username-btn:hover:not(.is-unlinking) {
  text-decoration-color: var(--color-error);
  color: var(--color-error);
}
.linked-username-btn.is-unlinking {
  opacity: 0.5;
  cursor: not-allowed;
}
.link-account-btn {
  cursor: pointer;
  transition: text-decoration-color var(--transition-normal), color var(--transition-normal);
  text-decoration: underline;
  text-decoration-color: transparent;
  user-select: none;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  color: var(--color-text);
  font-weight: 500;
}
.link-account-btn:hover {
  text-decoration-color: var(--color-text);
}

.passkey-input-container {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  animation: slideUpFade 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes slideUpFade {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.passkey-input {
  padding: 0.25rem 0;
  font-size: var(--text-sm);
  max-width: 140px;
  border-bottom: 1.5px solid var(--color-border);
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--radius-full);
  border: none;
  cursor: pointer;
  background: transparent;
  color: var(--color-text-muted);
  transition: all var(--transition-fast);
}

.passkey-submit-btn:not(:disabled):hover {
  color: var(--color-success);
  background: rgba(26, 138, 96, 0.1);
}

.passkey-submit-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.passkey-cancel-btn:hover {
  color: var(--color-error);
  background: rgba(255, 150, 0, 0.1);
}
</style>
