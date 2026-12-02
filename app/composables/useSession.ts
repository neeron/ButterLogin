import type { SessionFactors, SessionState } from '~/types/auth'

/** Returns true when the session has at least one verified authentication factor beyond user identity. */
export function hasVerifiedAuthFactor(factors?: SessionFactors | null): boolean {
  return Boolean(
    factors?.password ||
    factors?.webAuthN ||
    factors?.intent ||
    factors?.totp ||
    factors?.otpSms ||
    factors?.otpEmail
  )
}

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
    hasVerifiedAuthFactor,
    upsertKnownSession,
    removeKnownSession,
    invalidateKnownSession
  }
}
