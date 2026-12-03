import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { clearNuxtState } from '#imports'
import { useAuthFlow } from '~/composables/useAuthFlow'
import { useSession } from '~/composables/useSession'

const { navigateToMock, routeMock } = vi.hoisted(() => ({
  navigateToMock: vi.fn(),
  routeMock: { query: {} as Record<string, any> },
}))

mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useRoute', () => () => routeMock)
mockNuxtImport('useCookie', () => (name: string, opts?: any) => useState(`mock-cookie:${name}`, opts?.default))

describe('useAuthFlow', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    clearNuxtState()
    vi.clearAllMocks()
    routeMock.query = {}
    fetchMock = vi.fn()
    vi.stubGlobal('$fetch', fetchMock)

    const { sessionCookie, knownSessionsCookie } = useSession()
    sessionCookie.value = null
    knownSessionsCookie.value = []
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('checkUsername', () => {
    it('routes to password, passkey, method-select, totp, or error based on availableMethods', async () => {
      const flow = useAuthFlow()
      const { sessionCookie } = useSession()

      const makeSessionCreateRes = () => ({
        sessionId: 's1',
        sessionToken: 't1',
        session: { factors: { user: { id: 'u1', loginName: 'alice', displayName: 'Alice' } } },
      })

      // Password only
      fetchMock
        .mockResolvedValueOnce(makeSessionCreateRes())
        .mockResolvedValueOnce({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSWORD'] })
      await flow.checkUsername('alice')
      expect(flow.currentStep.value).toBe('password')
      // Should NOT persist cookie yet because no verified auth factor
      expect(sessionCookie.value).toBeNull()

      // Passkey only
      fetchMock
        .mockResolvedValueOnce(makeSessionCreateRes())
        .mockResolvedValueOnce({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSKEY'] })
      await flow.checkUsername('alice')
      expect(flow.currentStep.value).toBe('passkey')

      // Both password & passkey -> method-select
      fetchMock
        .mockResolvedValueOnce(makeSessionCreateRes())
        .mockResolvedValueOnce({
          authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSWORD', 'AUTHENTICATION_METHOD_TYPE_PASSKEY'],
        })
      await flow.checkUsername('alice')
      expect(flow.currentStep.value).toBe('method-select')

      // TOTP only
      fetchMock
        .mockResolvedValueOnce(makeSessionCreateRes())
        .mockResolvedValueOnce({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_TOTP'] })
      await flow.checkUsername('alice')
      expect(flow.currentStep.value).toBe('totp')

      // No supported methods -> sets error
      fetchMock
        .mockResolvedValueOnce(makeSessionCreateRes())
        .mockResolvedValueOnce({ authMethodTypes: [] })
      await flow.checkUsername('alice')
      expect(flow.error.value?.message).toBe('No supported authentication methods found for this user.')
    })

    it('finalizes directly when idpIntentId and idpIntentToken are provided', async () => {
      const flow = useAuthFlow()
      const { sessionCookie } = useSession()

      fetchMock
        .mockResolvedValueOnce({
          sessionId: 's-idp',
          sessionToken: 't-idp',
          session: {
            factors: {
              user: { id: 'u1', loginName: 'alice', displayName: 'Alice' },
              intent: { verifiedAt: '2026-01-01' },
            },
          },
        })
        .mockResolvedValueOnce({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_IDP'] })

      await flow.checkUsername('alice', 'int-1', 'tok-1')
      expect(sessionCookie.value).toEqual({ sessionId: 's-idp', sessionToken: 't-idp' })
      expect(navigateToMock).toHaveBeenCalledWith('/signedin')
    })
  })

  describe('verifyPassword & verifyTotp', () => {
    it('routes to totp after password when TOTP is configured, then finalizes on verifyTotp', async () => {
      const flow = useAuthFlow()
      const { sessionState, sessionCookie } = useSession()
      sessionState.value = { sessionId: 's1', sessionToken: 't1', userId: 'u1' }
      flow.availableMethods.value = ['AUTHENTICATION_METHOD_TYPE_PASSWORD', 'AUTHENTICATION_METHOD_TYPE_TOTP']
      flow.authRequestId.value = 'auth-req-1'

      fetchMock.mockResolvedValueOnce({
        sessionToken: 't2',
        session: { factors: { password: { verifiedAt: '2026-01-01' } } },
      })
      await flow.verifyPassword('secret')
      expect(flow.currentStep.value).toBe('totp')

      fetchMock
        .mockResolvedValueOnce({
          sessionToken: 't3',
          session: { factors: { password: { verifiedAt: '2026-01-01' }, totp: { verifiedAt: '2026-01-01' } } },
        })
        .mockResolvedValueOnce({ callbackUrl: 'https://rp.example.com/cb?code=abc' })

      await flow.verifyTotp('123456')
      expect(sessionCookie.value).toEqual({ sessionId: 's1', sessionToken: 't3' })
      expect(navigateToMock).toHaveBeenCalledWith('https://rp.example.com/cb?code=abc', { external: true })
    })

    it('sets formatted error on invalid password', async () => {
      const flow = useAuthFlow()
      const { sessionState } = useSession()
      sessionState.value = { sessionId: 's1', sessionToken: 't1' }

      fetchMock.mockRejectedValueOnce({ statusCode: 400, statusMessage: 'Wrong password' })
      await flow.verifyPassword('bad')
      expect(flow.error.value).toEqual({ message: 'Wrong password', code: '400' })
    })
  })

  describe('passkey challenge and verification', () => {
    it('requests passkey challenge and verifies passkey', async () => {
      const flow = useAuthFlow()
      const { sessionState } = useSession()
      sessionState.value = { sessionId: 's1', sessionToken: 't1' }

      fetchMock.mockResolvedValueOnce({
        sessionToken: 't2',
        challenges: { webAuthN: { publicKeyCredentialRequestOptions: { publicKey: { challenge: 'abc' } } } },
      })

      const chal = await flow.requestPasskeyChallenge()
      expect(chal).toEqual({ publicKey: { challenge: 'abc' } })
      expect(flow.passkeyChallenge.value).toEqual({ publicKey: { challenge: 'abc' } })

      fetchMock.mockResolvedValueOnce({
        sessionToken: 't3',
        session: { factors: { webAuthN: { verifiedAt: '2026-01-01', userVerified: true } } },
      })
      await flow.verifyPasskey({ id: 'cred-1' })
      expect(navigateToMock).toHaveBeenCalledWith('/signedin')
    })
  })

  describe('finalizeAuthentication', () => {
    it('handles interaction_required callback URL by loading auth methods and prompting MFA', async () => {
      const flow = useAuthFlow()
      const { sessionState } = useSession()
      sessionState.value = { sessionId: 's1', sessionToken: 't1', userId: 'u1' }
      flow.authRequestId.value = 'auth-1'

      fetchMock
        .mockResolvedValueOnce({
          callbackUrl: 'https://rp.example.com/cb?error=interaction_required&error_description=mfa+required',
        })
        .mockResolvedValueOnce({
          authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSWORD', 'AUTHENTICATION_METHOD_TYPE_TOTP'],
        })

      await flow.finalizeAuthentication()
      expect(flow.currentStep.value).toBe('totp')
      expect(navigateToMock).not.toHaveBeenCalled()
    })
  })

  describe('parseAuthRequest & selectKnownSession', () => {
    it('captures query params and restores valid session cookie to account-picker or /signedin', async () => {
      const flow = useAuthFlow()
      const { sessionCookie } = useSession()
      routeMock.query = { authRequest: 'auth-123', loginName: 'alice' }
      sessionCookie.value = { sessionId: 's1', sessionToken: 't1' }

      fetchMock.mockResolvedValueOnce({
        session: {
          factors: {
            user: { id: 'u1', loginName: 'alice', displayName: 'Alice' },
            password: { verifiedAt: '2026-01-01' },
          },
        },
      })

      await flow.parseAuthRequest()
      expect(flow.authRequestId.value).toBe('auth-123')
      expect(flow.prefilledUsername.value).toBe('alice')
      expect(flow.currentStep.value).toBe('account-picker')
    })

    it('handles expired session cookie (404) by invalidating known session and prefilling username', async () => {
      const flow = useAuthFlow()
      const { sessionCookie, knownSessionsCookie, upsertKnownSession } = useSession()
      upsertKnownSession({ sessionId: 's-exp', sessionToken: 't-exp', loginName: 'bob', displayName: 'Bob' })
      sessionCookie.value = { sessionId: 's-exp', sessionToken: 't-exp' }

      fetchMock.mockRejectedValueOnce({ statusCode: 404, statusMessage: 'Not Found' })
      await flow.parseAuthRequest()

      expect(sessionCookie.value).toBeNull()
      expect(knownSessionsCookie.value[0].sessionToken).toBeNull()
      expect(flow.prefilledUsername.value).toBe('bob')
      expect(flow.error.value?.message).toBe('Your session has expired. Please reauthenticate.')
      expect(flow.currentStep.value).toBe('username')
    })

    it('respects prompt=login by forcing username step', async () => {
      const flow = useAuthFlow()
      routeMock.query = { prompt: 'login' }
      await flow.parseAuthRequest()
      expect(flow.currentStep.value).toBe('username')
    })

    it('selectKnownSession handles signed-out session without network call and restores active session', async () => {
      const flow = useAuthFlow()
      await flow.selectKnownSession({
        sessionId: 's1',
        sessionToken: '',
        loginName: 'bob',
        displayName: 'Bob',
      })
      expect(flow.prefilledUsername.value).toBe('bob')
      expect(flow.currentStep.value).toBe('username')

      fetchMock.mockResolvedValueOnce({
        session: {
          factors: {
            user: { id: 'u2', loginName: 'carol', displayName: 'Carol' },
            password: { verifiedAt: '2026-01-01' },
          },
        },
      })
      await flow.selectKnownSession({
        sessionId: 's2',
        sessionToken: 't2',
        loginName: 'carol',
        displayName: 'Carol',
      })
      expect(navigateToMock).toHaveBeenCalledWith('/signedin')
    })
  })

  describe('navigateAfterIdpSession, goBack, and reset', () => {
    it('routes after IDP session based on MFA methods', async () => {
      const flow = useAuthFlow()
      const { sessionState } = useSession()
      sessionState.value = { sessionId: 's1', sessionToken: 't1', userId: 'u1' }

      fetchMock.mockResolvedValueOnce({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_TOTP'] })
      await flow.navigateAfterIdpSession({ authRequest: 'a1' })
      expect(flow.currentStep.value).toBe('totp')
      expect(navigateToMock).toHaveBeenCalledWith({ path: '/login', query: { authRequest: 'a1' } })

      fetchMock.mockResolvedValueOnce({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSKEY'] })
      await flow.navigateAfterIdpSession({ authRequest: 'a1' })
      expect(flow.currentStep.value).toBe('passkey')
    })

    it('goBack transitions cleanly and reset clears all state', () => {
      const flow = useAuthFlow()
      const { sessionState, sessionCookie } = useSession()
      sessionState.value = { sessionId: 's1', sessionToken: 't1' }
      sessionCookie.value = { sessionId: 's1', sessionToken: 't1' }

      flow.currentStep.value = 'totp'
      flow.goBack()
      expect(flow.currentStep.value).toBe('password')

      flow.availableMethods.value = ['AUTHENTICATION_METHOD_TYPE_PASSWORD', 'AUTHENTICATION_METHOD_TYPE_PASSKEY']
      flow.goBack()
      expect(flow.currentStep.value).toBe('method-select')

      flow.goBack()
      expect(flow.currentStep.value).toBe('username')
      expect(sessionState.value).toBeNull()

      flow.authRequestId.value = 'a1'
      flow.samlRequestId.value = 'saml1'
      flow.error.value = { message: 'err' }
      flow.reset()
      expect(flow.authRequestId.value).toBeNull()
      expect(flow.samlRequestId.value).toBeNull()
      expect(flow.error.value).toBeNull()
      expect(sessionCookie.value).toBeNull()
    })
  })
})
