import type { SessionState } from '~/types/auth'

export function useSession() {
  const sessionState = useState<SessionState | null>('auth-session', () => null)
  const sessionCookie = useCookie<{sessionId: string, sessionToken: string} | null>('butterlogin-session', { 
    default: () => null,
    maxAge: 60 * 60 * 24 * 7 // 1 week
  })
  const knownSessionsCookie = useCookie<any[]>('butterlogin-known-sessions', {
    default: () => [],
    maxAge: 60 * 60 * 24 * 30 // 30 days
  })

  function upsertKnownSession(session: SessionState | null) {
    if (!session || !session.sessionId) return
    const existing = knownSessionsCookie.value?.filter(s => s.sessionId !== session.sessionId) || []
    existing.push({
      sessionId: session.sessionId,
      sessionToken: session.sessionToken,
      loginName: session.loginName || '',
      displayName: session.displayName || '',
      avatarUrl: session.factors?.user?.avatarUrl
    })
    knownSessionsCookie.value = existing
  }

  function removeKnownSession(sessionId: string) {
    knownSessionsCookie.value = (knownSessionsCookie.value || []).filter(s => s.sessionId !== sessionId)
  }

  function invalidateKnownSession(sessionId: string) {
    const sessions = knownSessionsCookie.value || []
    const index = sessions.findIndex(s => s.sessionId === sessionId)
    if (index !== -1) {
      sessions[index].sessionToken = null
      knownSessionsCookie.value = [...sessions]
    }
  }

  return {
    sessionState,
    sessionCookie,
    knownSessionsCookie,
    upsertKnownSession,
    removeKnownSession,
    invalidateKnownSession
  }
}
