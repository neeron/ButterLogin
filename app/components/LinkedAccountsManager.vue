<template>
  <div v-if="allAccounts.length > 0" class="linked-accounts" style="margin-top: 1.5rem;">
    <h3 style="font-size: var(--text-sm); font-weight: 600; color: var(--color-text); margin-bottom: var(--space-3);">Linked Accounts</h3>
    <div class="session-info">
      <div v-for="account in allAccounts" :key="account.id" class="session-info__row" style="align-items: center;">
        <span class="session-info__label">{{ account.name }}</span>
        <div class="session-info__value" style="display: flex; justify-content: flex-end;">
          <template v-if="account.isLinked">
            <span
              class="linked-username-btn"
              :class="{ 'is-unlinking': unlinking === account.id }"
              @click="unlinking !== account.id && unlinkAccount(account.id, account.linkedUserId)"
              title="Click to unlink"
            >
              {{ unlinking === account.id ? 'Unlinking...' : account.linkedUserName }}
            </span>
          </template>
          <span
            v-else
            class="link-account-btn"
            @click="startIdpLogin(account.id, getProviderSlug(account.type), sessionState?.sessionId)"
          >
            Link
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  linkedIdps: any[]
}>()

const emit = defineEmits<{
  (e: 'unlinked', idpId: string): void
}>()

const { sessionState, activeIdps, startIdpLogin } = useAuth()
const unlinking = ref<string | null>(null)

const allAccounts = computed(() => {
  const accounts = []
  
  for (const idp of activeIdps.value) {
    const linked = props.linkedIdps.find((l: any) => l.idpId === idp.id)
    accounts.push({
      id: idp.id,
      name: idp.name,
      type: idp.type,
      isLinked: !!linked,
      linkedUserName: linked ? (linked.userName || linked.userId) : null,
      linkedUserId: linked ? linked.userId : null
    })
  }

  for (const linked of props.linkedIdps) {
    if (!accounts.find(a => a.id === linked.idpId)) {
      accounts.push({
        id: linked.idpId,
        name: linked.idpName || linked.idpId,
        type: 'generic',
        isLinked: true,
        linkedUserName: linked.userName || linked.userId,
        linkedUserId: linked.userId
      })
    }
  }
  
  return accounts
})

async function unlinkAccount(idpId: string, linkedUserId: string) {
  if (!sessionState.value?.sessionId || !sessionState.value?.sessionToken) return
  unlinking.value = idpId
  try {
    await $fetch('/api/session/unlink-idp', {
      method: 'POST',
      body: {
        sessionId: sessionState.value.sessionId,
        sessionToken: sessionState.value.sessionToken,
        idpId,
        linkedUserId
      }
    })
    emit('unlinked', idpId)
  } catch (err) {
    console.error('Failed to unlink IDP', err)
    alert('Failed to unlink account. Please try again.')
  } finally {
    unlinking.value = null
  }
}

function getProviderSlug(type: number | string): string {
  if (type === 1 || type === 'IDENTITY_PROVIDER_TYPE_OIDC') return 'oidc'
  if (type === 3 || type === 'IDENTITY_PROVIDER_TYPE_LDAP') return 'ldap'
  if (type === 4 || type === 'IDENTITY_PROVIDER_TYPE_OAUTH') return 'oauth'
  return 'generic'
}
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
</style>
