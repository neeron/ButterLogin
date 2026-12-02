import type { AuthStep, KnownSession, LoginSettings } from '~/types/auth'
import { formatAuthError } from '~/utils/error'

export function useAuthFlow() {
  const currentStep = useState<AuthStep>('auth-step', () => 'username')
  const error = useState<any>('auth-error', () => null)
  const loading = useState<boolean>('auth-loading', () => false)
  const availableMethods = useState<string[]>('auth-methods', () => [])
  const passkeyChallenge = useState<any>('auth-passkey-challenge', () => null)
  const prefilledUsername = useState<string>('auth-prefilled-username', () => '')
  const loginSettings = useState<LoginSettings | null>('auth-login-settings', () => null)
  const loginSettingsLoaded = useState<boolean>('auth-login-settings-loaded', () => false)
  
  const authRequestId = useState<string | null>('auth-request-id', () => null)
  const samlRequestId = useState<string | null>('saml-request-id', () => null)

  const { sessionState, sessionCookie, hasVerifiedAuthFactor, upsertKnownSession, knownSessionsCookie, removeKnownSession, invalidateKnownSession } = useSession()

  function clearPendingSession() {
    const pendingId = sessionState.value?.sessionId
    sessionState.value = null
    if (pendingId && sessionCookie.value?.sessionId === pendingId) {
      sessionCookie.value = null
    }
  }

  async function fetchLoginSettings({ force = false } = {}) {
    if (loginSettingsLoaded.value && !force) return loginSettings.value
    try {
      const route = useRoute()
      const params: Record<string, string> = {}
      const reqId = (route.query.authRequest as string) || authRequestId.value
      if (reqId) params.authRequest = reqId
      if (route.query.organization) params.organization = route.query.organization as string

      const res = await $fetch('/api/settings/login', { params }) as any
      loginSettings.value = res?.settings || null
      loginSettingsLoaded.value = true
    } catch (e) {
      console.error('Failed to fetch login settings', e)
    }
    return loginSettings.value
  }

  // Fetch and cache auth methods for a user. Pass an explicit userId or falls
  // back to the current session user. Skips the request when methods are
  // already populated (used by finalizeAuthentication to avoid double-fetching).
  async function loadAuthMethods(userId?: string | null, { force = false } = {}) {
    const uid = userId ?? sessionState.value?.userId
    if (!uid) return
    if (!force && availableMethods.value.length > 0) return
    try {
      const methods = await $fetch('/api/session/auth-methods', { params: { userId: uid } })
      availableMethods.value = (methods as any)?.authMethodTypes || []
    } catch (e) {
      console.error('Failed to fetch auth methods', e)
    }
  }

  // Parse OIDC/SAML requests from URL
  async function parseAuthRequest() {
    const route = useRoute()
    if (route.query.authRequest) authRequestId.value = route.query.authRequest as string
    if (route.query.samlRequest) samlRequestId.value = route.query.samlRequest as string
    if (typeof route.query.loginName === 'string' && route.query.loginName) {
      prefilledUsername.value = route.query.loginName
    }

    const isExplicitPrompt = route.query.prompt === 'select_account' || route.query.prompt === 'login'
    
    // If we are already mid-flow (e.g., redirected from IDP process) and no explicit prompt, do not override step
    if (!isExplicitPrompt && currentStep.value !== 'username' && currentStep.value !== 'account-picker') {
      return
    }

    if (route.query.prompt === 'login') {
      currentStep.value = 'username'
      return
    }

    if (sessionState.value && !hasVerifiedAuthFactor(sessionState.value.factors)) {
      clearPendingSession()
    }

    // If we have a session cookie but no active session, try to restore it
    if (sessionCookie.value && !sessionState.value) {
      try {
        const result = await $fetch('/api/session/current', {
          method: 'POST',
          body: {
            sessionId: sessionCookie.value.sessionId,
            sessionToken: sessionCookie.value.sessionToken
          }
        })
        const res = result as any
        if (hasVerifiedAuthFactor(res.session?.factors)) {
          sessionState.value = {
            sessionId: sessionCookie.value!.sessionId,
            sessionToken: sessionCookie.value!.sessionToken,
            loginName: res.session?.factors?.user?.loginName || '',
            userId: res.session?.factors?.user?.id,
            displayName: res.session?.factors?.user?.displayName || '',
            factors: res.session?.factors,
          }
        } else {
          sessionCookie.value = null
          sessionState.value = null
        }
      } catch (err: any) {
        const failedSessionId = sessionCookie.value?.sessionId
        sessionCookie.value = null
        sessionState.value = null

        if (failedSessionId && (err?.statusCode === 404 || err?.statusMessage === 'Not Found' || err?.data?.message?.includes('not_found') || err?.data?.message?.includes('QUERY-SFeaa'))) {
          const failedSession = knownSessionsCookie.value?.find(s => s.sessionId === failedSessionId)
          if (failedSession) {
            invalidateKnownSession(failedSessionId)
            prefilledUsername.value = failedSession.loginName
            error.value = { message: 'Your session has expired. Please reauthenticate.' }
            currentStep.value = 'username'
            return
          }
        }
      }
    }

    if (sessionState.value) {
      upsertKnownSession(sessionState.value)
      if (authRequestId.value || samlRequestId.value || route.query.prompt === 'select_account') {
        currentStep.value = 'account-picker'
      } else {
        return navigateTo('/signedin')
      }
    } else if (knownSessionsCookie.value && knownSessionsCookie.value.length > 0) {
      currentStep.value = 'account-picker'
    } else {
      currentStep.value = 'username'
    }
  }

  async function selectKnownSession(session: KnownSession) {
    if (loading.value) return
    error.value = null

    if (!session.sessionToken) {
      prefilledUsername.value = session.loginName
      currentStep.value = 'username'
      return
    }

    loading.value = true
    try {
      if (sessionState.value?.sessionId !== session.sessionId) {
        sessionCookie.value = { sessionId: session.sessionId, sessionToken: session.sessionToken }
        sessionState.value = null
        availableMethods.value = []

        try {
          const res = await $fetch('/api/session/current', {
            method: 'POST',
            body: {
              sessionId: session.sessionId,
              sessionToken: session.sessionToken,
            },
          }) as any

          if (!hasVerifiedAuthFactor(res.session?.factors)) {
            sessionCookie.value = null
            sessionState.value = null
            invalidateKnownSession(session.sessionId)
            prefilledUsername.value = session.loginName
            currentStep.value = 'username'
            return
          }

          sessionState.value = {
            sessionId: session.sessionId,
            sessionToken: session.sessionToken,
            loginName: res.session?.factors?.user?.loginName || session.loginName || '',
            userId: res.session?.factors?.user?.id,
            displayName: res.session?.factors?.user?.displayName || session.displayName || '',
            factors: res.session?.factors,
          }
        } catch (err: any) {
          sessionCookie.value = null
          sessionState.value = null

          if (
            err?.statusCode === 401 ||
            err?.statusCode === 404 ||
            err?.statusMessage === 'Not Found' ||
            err?.data?.message?.includes('not_found') ||
            err?.data?.message?.includes('QUERY-SFeaa')
          ) {
            invalidateKnownSession(session.sessionId)
            prefilledUsername.value = session.loginName
            error.value = { message: 'Your session has expired. Please reauthenticate.' }
            currentStep.value = 'username'
            return
          }

          error.value = formatAuthError(err, 'Failed to restore session. Please sign in again.')
          return
        }
      }

      await finalizeAuthentication()
    } finally {
      loading.value = false
    }
  }

  async function checkUsername(loginName: string, idpIntentId?: string, idpIntentToken?: string) {
    loading.value = true
    error.value = null
    try {
      const result = await $fetch('/api/session/create', {
        method: 'POST',
        body: { loginName, idpIntentId, idpIntentToken },
      })

      const res = result as any
      sessionState.value = {
        sessionId: res.sessionId,
        sessionToken: res.sessionToken,
        loginName: res.session?.factors?.user?.loginName || loginName,
        userId: res.details?.userId || res.session?.factors?.user?.id,
        displayName: res.session?.factors?.user?.displayName || loginName,
        factors: res.session?.factors,
      }
      if (hasVerifiedAuthFactor(sessionState.value.factors)) {
        sessionCookie.value = {
          sessionId: res.sessionId,
          sessionToken: res.sessionToken,
        }
      }

      await loadAuthMethods(sessionState.value?.factors?.user?.id, { force: true })

      const hasPassword = availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_PASSWORD')
      const hasPasskey = availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_PASSKEY')
      const hasTotp = availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_TOTP')

      if (idpIntentId && idpIntentToken) {
        await finalizeAuthentication()
      } else if (hasPasskey && !hasPassword) {
        currentStep.value = 'passkey'
      } else if (hasPassword && !hasPasskey) {
        currentStep.value = 'password'
      } else if (hasPassword && hasPasskey) {
        currentStep.value = 'method-select'
      } else if (hasTotp) {
        currentStep.value = 'totp'
      } else {
        error.value = { message: 'No supported authentication methods found for this user.' }
      }
    } catch (err: any) {
      error.value = formatAuthError(err, 'Failed to find user. Please check your username.')
    } finally {
      loading.value = false
    }
  }

  async function verifyPassword(password: string) {
    if (!sessionState.value) return
    loading.value = true
    error.value = null
    try {
      const result = await $fetch('/api/session/password', {
        method: 'POST',
        body: {
          sessionId: sessionState.value.sessionId,
          sessionToken: sessionState.value.sessionToken,
          password,
        },
      })

      sessionState.value.sessionToken = (result as any).sessionToken || sessionState.value.sessionToken
      sessionState.value.factors = (result as any).session?.factors || {
        ...sessionState.value.factors,
        password: { verifiedAt: new Date().toISOString() },
      }

      if (availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_TOTP')) {
        currentStep.value = 'totp'
      } else {
        sessionCookie.value = {
          sessionId: sessionState.value.sessionId,
          sessionToken: sessionState.value.sessionToken,
        }
        await finalizeAuthentication()
      }
    } catch (err: any) {
      error.value = formatAuthError(err, 'Invalid password. Please try again.')
    } finally {
      loading.value = false
    }
  }

  async function verifyTotp(code: string) {
    if (!sessionState.value) return
    loading.value = true
    error.value = null
    try {
      const result = await $fetch('/api/session/totp', {
        method: 'POST',
        body: {
          sessionId: sessionState.value.sessionId,
          sessionToken: sessionState.value.sessionToken,
          code,
        },
      })

      sessionState.value.sessionToken = (result as any).sessionToken || sessionState.value.sessionToken
      sessionState.value.factors = (result as any).session?.factors || {
        ...sessionState.value.factors,
        totp: { verifiedAt: new Date().toISOString() },
      }
      sessionCookie.value = {
        sessionId: sessionState.value.sessionId,
        sessionToken: sessionState.value.sessionToken,
      }

      await finalizeAuthentication()
    } catch (err: any) {
      error.value = formatAuthError(err, 'Invalid code. Please try again.')
    } finally {
      loading.value = false
    }
  }

  async function requestPasskeyChallenge() {
    if (!sessionState.value) return
    loading.value = true
    error.value = null
    try {
      const config = useRuntimeConfig()
      const result = await $fetch('/api/session/passkey-challenge', {
        method: 'POST',
        body: {
          sessionId: sessionState.value.sessionId,
          sessionToken: sessionState.value.sessionToken,
          domain: config.public.appDomain,
        },
      })

      sessionState.value.sessionToken = (result as any).sessionToken || sessionState.value.sessionToken
      passkeyChallenge.value = (result as any).challenges?.webAuthN?.publicKeyCredentialRequestOptions

      return passkeyChallenge.value
    } catch (err: any) {
      error.value = formatAuthError(err, 'Failed to request passkey challenge.')
      return null
    } finally {
      loading.value = false
    }
  }

  async function verifyPasskey(credentialAssertionData: any) {
    if (!sessionState.value) return
    loading.value = true
    error.value = null
    try {
      const result = await $fetch('/api/session/passkey-verify', {
        method: 'POST',
        body: {
          sessionId: sessionState.value.sessionId,
          sessionToken: sessionState.value.sessionToken,
          credentialAssertionData,
        },
      })

      sessionState.value.sessionToken = (result as any).sessionToken || sessionState.value.sessionToken
      sessionState.value.factors = (result as any).session?.factors || {
        ...sessionState.value.factors,
        webAuthN: { verifiedAt: new Date().toISOString(), userVerified: true },
      }
      sessionCookie.value = { sessionId: sessionState.value.sessionId, sessionToken: sessionState.value.sessionToken }

      await finalizeAuthentication()
    } catch (err: any) {
      error.value = formatAuthError(err, 'Passkey verification failed.')
    } finally {
      loading.value = false
    }
  }

  async function finalizeAuthentication() {
    if (!sessionState.value) return

    sessionCookie.value = {
      sessionId: sessionState.value.sessionId,
      sessionToken: sessionState.value.sessionToken,
    }

    if (!authRequestId.value && !samlRequestId.value) {
      upsertKnownSession(sessionState.value)
      return navigateTo('/signedin')
    }

    loading.value = true
    error.value = null
    try {
      const result = await $fetch('/api/session/finalize', {
        method: 'POST',
        body: {
          authRequestId: authRequestId.value,
          samlRequestId: samlRequestId.value,
          sessionId: sessionState.value.sessionId,
          sessionToken: sessionState.value.sessionToken,
        },
      })

      const callbackUrl = (result as any)?.callbackUrl
      if (callbackUrl) {
        try {
          const urlObj = new URL(callbackUrl, window.location.origin)
          if (urlObj.searchParams.get('error') === 'interaction_required') {
            await loadAuthMethods()

            if (availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_TOTP')) {
              currentStep.value = 'totp'
            } else if (availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_PASSKEY')) {
              currentStep.value = 'passkey'
            } else if (availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_PASSWORD')) {
              currentStep.value = 'password'
            } else {
              error.value = { message: 'Further authentication is required, but no methods are available.' }
              return navigateTo('/signedin')
            }
            return
          }
        } catch (e) {}
        upsertKnownSession(sessionState.value)
        navigateTo(callbackUrl, { external: true })
      } else {
        upsertKnownSession(sessionState.value)
        return navigateTo('/signedin')
      }
    } catch (err: any) {
      error.value = formatAuthError(err, 'Failed to finalize authentication.')
      return navigateTo('/signedin')
    } finally {
      loading.value = false
    }
  }

  // Called by IDP pages (process.vue, complete-registration.vue) after they
  // have created/set the session. Loads auth methods and routes to the correct
  // MFA step, or finalizes authentication if no second factor is required.
  async function navigateAfterIdpSession(cleanQuery: Record<string, any>) {
    await loadAuthMethods(null, { force: true })

    const hasTotp    = availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_TOTP')
    const hasU2F     = availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_U2F')
    const hasPasskey = availableMethods.value.includes('AUTHENTICATION_METHOD_TYPE_PASSKEY')

    if (hasTotp || hasU2F) {
      currentStep.value = 'totp'
      return navigateTo({ path: '/login', query: cleanQuery })
    }
    if (hasPasskey) {
      currentStep.value = 'passkey'
      return navigateTo({ path: '/login', query: cleanQuery })
    }
    await finalizeAuthentication()
  }

  function selectMethod(method: AuthStep) {
    error.value = null
    currentStep.value = method
  }

  function goBack() {
    error.value = null
    if (currentStep.value === 'method-select') {
      currentStep.value = 'username'
      clearPendingSession()
    } else if (currentStep.value === 'password' || currentStep.value === 'passkey') {
      const hasMultipleMethods = availableMethods.value.length > 1
      currentStep.value = hasMultipleMethods ? 'method-select' : 'username'
      if (currentStep.value === 'username') {
        clearPendingSession()
      }
    } else if (currentStep.value === 'totp') {
      currentStep.value = 'password'
    }
  }

  function reset() {
    sessionState.value = null
    sessionCookie.value = null
    currentStep.value = 'username'
    error.value = null
    authRequestId.value = null
    samlRequestId.value = null
    loading.value = false
    availableMethods.value = []
    passkeyChallenge.value = null
  }

  return {
    currentStep,
    error,
    loading,
    authRequestId,
    samlRequestId,
    availableMethods,
    passkeyChallenge,
    prefilledUsername,
    loginSettings,
    fetchLoginSettings,
    parseAuthRequest,
    selectKnownSession,
    checkUsername,
    verifyPassword,
    verifyTotp,
    requestPasskeyChallenge,
    verifyPasskey,
    finalizeAuthentication,
    navigateAfterIdpSession,
    selectMethod,
    goBack,
    reset,
  }
}
