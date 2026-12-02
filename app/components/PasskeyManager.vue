<template>
  <div v-if="webAuthnSupported" class="mt-6">
    <h3 class="text-sm font-semibold text-ink mb-3">Passkeys</h3>
    <div class="session-info">
      <div v-for="passkey in passkeys" :key="passkey.id" class="session-info-row items-center">
        <span class="session-info-label">{{ passkey.name || 'Passkey' }}</span>
        <div class="session-info-value flex justify-end">
          <span
            class="cursor-pointer transition-[text-decoration-color,color] duration-220 line-through decoration-transparent select-none inline-flex items-center justify-end flex-1"
            :class="removingPasskey === passkey.id ? 'opacity-50 cursor-not-allowed' : 'hover:decoration-error hover:text-error'"
            @click="removingPasskey !== passkey.id && removePasskey(passkey.id)"
            title="Click to remove"
          >
            {{ removingPasskey === passkey.id ? 'Removing...' : 'Remove' }}
          </span>
        </div>
      </div>
      <!-- Register Passkey Row -->
      <div class="session-info-row items-center min-h-[28px]">
        <span class="session-info-label">New passkey</span>
        <div class="session-info-value flex justify-end items-center gap-2 flex-1">
          <template v-if="!showPasskeyInput">
            <span
              class="cursor-pointer transition-[text-decoration-color,color] duration-220 underline decoration-transparent hover:decoration-ink select-none inline-flex items-center justify-end text-ink font-medium"
              @click="showPasskeyInput = true"
            >
              Register
            </span>
          </template>
          <template v-else>
            <div class="flex items-center gap-2 animate-slide-up-fade">
              <input 
                v-model="newPasskeyName"
                ref="passkeyInputRef"
                type="text" 
                placeholder="Name (e.g. MacBook)"
                class="form-input py-1 text-sm max-w-[140px]"
                @keyup.enter="newPasskeyName.trim() && !registeringPasskey && startPasskeyRegistration()"
              />
              <button 
                class="flex items-center justify-center size-6 rounded-full border-0 cursor-pointer bg-transparent text-ink-muted transition-all duration-140 enabled:hover:text-success enabled:hover:bg-success/10 disabled:opacity-50 disabled:cursor-not-allowed" 
                :disabled="!newPasskeyName.trim() || registeringPasskey"
                @click="newPasskeyName.trim() && !registeringPasskey && startPasskeyRegistration()"
                title="Confirm"
              >
                <span v-if="!registeringPasskey" class="i-lucide-check size-4" aria-hidden="true" />
                <span v-else class="text-xs">...</span>
              </button>
              <button 
                class="flex items-center justify-center size-6 rounded-full border-0 cursor-pointer bg-transparent text-ink-muted transition-all duration-140 hover:text-error hover:bg-error/10"
                v-if="!registeringPasskey"
                @click="showPasskeyInput = false; newPasskeyName = ''"
                title="Cancel"
              >
                <span class="i-lucide-x size-4" aria-hidden="true" />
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
