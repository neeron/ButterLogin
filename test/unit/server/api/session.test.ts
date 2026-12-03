import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setupNitroGlobals, createMockEvent, createDefaultRuntimeConfig } from '../../../helpers/nitro'

describe('server/api/session/*', () => {
  const originalEnv = { ...process.env }
  let globals: Record<string, any>

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = { ...originalEnv }
    delete process.env.APP_DOMAIN
    globals = setupNitroGlobals({
      searchUsers: vi.fn(),
      createSession: vi.fn(),
      getZitadelSession: vi.fn(),
      retrieveIdentityProviderIntent: vi.fn(),
      finalizeAuth: vi.fn(),
      finalizeSamlAuth: vi.fn(),
      updateZitadelSession: vi.fn(),
      listIDPLinks: vi.fn(),
      getUserByID: vi.fn(),
      deleteSession: vi.fn(),
      removeIDPLink: vi.fn(),
      listAuthMethods: vi.fn(),
    })
  })

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.unstubAllGlobals()
  })

  describe('create.post.ts', () => {
    it('throws 400 when missing both loginName and IDP intent', async () => {
      const handler = (await import('../../../../server/api/session/create.post')).default
      globals.readBody.mockResolvedValue({})
      await expect(handler(createMockEvent())).rejects.toMatchObject({
        statusCode: 400,
      })
    })

    it('creates session by userId when searchUsers finds 1 match, then fetches full session', async () => {
      const handler = (await import('../../../../server/api/session/create.post')).default
      globals.readBody.mockResolvedValue({ loginName: 'alice@example.com' })
      globals.searchUsers.mockResolvedValue({ result: [{ id: 'u-1' }] })
      globals.createSession.mockResolvedValue({ sessionId: 's-1', sessionToken: 't-1' })
      globals.getZitadelSession.mockResolvedValue({ session: { id: 's-1', factors: { user: { id: 'u-1' } } } })

      const res = await handler(createMockEvent())
      expect(globals.createSession).toHaveBeenCalledWith(expect.anything(), null, 'u-1')
      expect(globals.getZitadelSession).toHaveBeenCalledWith(expect.anything(), 's-1', 't-1')
      expect(res).toEqual({
        sessionId: 's-1',
        sessionToken: 't-1',
        session: { id: 's-1', factors: { user: { id: 'u-1' } } },
      })
    })

    it('falls back to loginName when searchUsers returns 0 or 2 matches', async () => {
      const handler = (await import('../../../../server/api/session/create.post')).default
      globals.readBody.mockResolvedValue({ loginName: 'bob' })
      globals.searchUsers.mockResolvedValue({ result: [] })
      globals.createSession.mockResolvedValue({ sessionId: 's-2', sessionToken: 't-2' })
      globals.getZitadelSession.mockResolvedValue({ session: { id: 's-2' } })

      await handler(createMockEvent())
      expect(globals.createSession).toHaveBeenCalledWith(expect.anything(), 'bob')

      globals.searchUsers.mockResolvedValue({ result: [{ id: 'u1' }, { id: 'u2' }] })
      await handler(createMockEvent())
      expect(globals.createSession).toHaveBeenLastCalledWith(expect.anything(), 'bob')
    })

    it('handles IDP intent flow and throws 400 when intent has no userId', async () => {
      const handler = (await import('../../../../server/api/session/create.post')).default
      globals.readBody.mockResolvedValue({ idpIntentId: 'int-1', idpIntentToken: 'tok-1' })
      globals.retrieveIdentityProviderIntent.mockResolvedValue({ userId: null })

      await expect(handler(createMockEvent())).rejects.toMatchObject({
        statusCode: 400,
        statusMessage: 'User must be created or linked manually first',
      })

      globals.retrieveIdentityProviderIntent.mockResolvedValue({ userId: 'u-idp' })
      globals.createSession.mockResolvedValue({ sessionId: 's-3', sessionToken: 't-3' })
      globals.getZitadelSession.mockResolvedValue({ session: { id: 's-3' } })

      const res = await handler(createMockEvent())
      expect(globals.createSession).toHaveBeenCalledWith(expect.anything(), null, 'u-idp', 'int-1', 'tok-1')
      expect(res.sessionId).toBe('s-3')
    })
  })

  describe('finalize.post.ts', () => {
    it('validates required fields and dispatches to OIDC or SAML finalization', async () => {
      const handler = (await import('../../../../server/api/session/finalize.post')).default

      globals.readBody.mockResolvedValue({ authRequestId: 'a1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1', samlRequestId: 'saml-1' })
      globals.finalizeSamlAuth.mockResolvedValue({ url: 'https://sp.example' })
      expect(await handler(createMockEvent())).toEqual({ url: 'https://sp.example' })
      expect(globals.finalizeSamlAuth).toHaveBeenCalledWith(expect.anything(), 'saml-1', 's1', 't1')

      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1', authRequestId: 'oidc-1' })
      globals.finalizeAuth.mockResolvedValue({ callbackUrl: 'https://rp.example' })
      expect(await handler(createMockEvent())).toEqual({ callbackUrl: 'https://rp.example' })
      expect(globals.finalizeAuth).toHaveBeenCalledWith(expect.anything(), 'oidc-1', 's1', 't1')
    })
  })

  describe('passkey-challenge.post.ts', () => {
    it('validates session and resolves domain precedence (APP_DOMAIN > host > runtimeConfig)', async () => {
      const handler = (await import('../../../../server/api/session/passkey-challenge.post')).default

      globals.readBody.mockResolvedValue({ sessionId: 's1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1' })
      globals.updateZitadelSession.mockResolvedValue({ challenges: {} })

      // 1. APP_DOMAIN env takes precedence
      process.env.APP_DOMAIN = 'env.example.com'
      await handler(createMockEvent({ headers: { host: 'header.example.com' } }))
      expect(globals.updateZitadelSession).toHaveBeenLastCalledWith(
        expect.anything(),
        's1',
        't1',
        null,
        { webAuthN: { domain: 'env.example.com', userVerificationRequirement: 1 } }
      )

      // 2. Host header fallback
      delete process.env.APP_DOMAIN
      await handler(createMockEvent({ headers: { host: 'header.example.com' } }))
      expect(globals.updateZitadelSession).toHaveBeenLastCalledWith(
        expect.anything(),
        's1',
        't1',
        null,
        { webAuthN: { domain: 'header.example.com', userVerificationRequirement: 1 } }
      )

      // 3. runtimeConfig fallback
      globals.useRuntimeConfig.mockReturnValue({
        ...createDefaultRuntimeConfig(),
        public: { appDomain: 'rt.example.com', zitadelDomain: '' },
      })
      await handler(createMockEvent())
      expect(globals.updateZitadelSession).toHaveBeenLastCalledWith(
        expect.anything(),
        's1',
        't1',
        null,
        { webAuthN: { domain: 'rt.example.com', userVerificationRequirement: 1 } }
      )
    })
  })

  describe('current.post.ts', () => {
    it('returns session, linkedIdps, and userData, and degrades cleanly on secondary fetch errors', async () => {
      const handler = (await import('../../../../server/api/session/current.post')).default
      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1' })
      globals.getZitadelSession.mockResolvedValue({
        session: { factors: { user: { id: 'u1' } } },
      })
      globals.listIDPLinks.mockResolvedValue({ result: [{ idpId: 'idp-1' }] })
      globals.getUserByID.mockResolvedValue({ user: { userId: 'u1' } })

      const res = await handler(createMockEvent())
      expect(res).toEqual({
        session: { factors: { user: { id: 'u1' } } },
        linkedIdps: [{ idpId: 'idp-1' }],
        userData: { userId: 'u1' },
      })

      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
      globals.listIDPLinks.mockRejectedValue(new Error('idp fail'))
      globals.getUserByID.mockRejectedValue(new Error('user fail'))
      const degraded = await handler(createMockEvent())
      expect(degraded).toEqual({
        session: { factors: { user: { id: 'u1' } } },
        linkedIdps: [],
        userData: null,
      })
      errSpy.mockRestore()
    })

    it('throws 401 when getZitadelSession fails without explicit statusCode', async () => {
      const handler = (await import('../../../../server/api/session/current.post')).default
      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1' })
      globals.getZitadelSession.mockRejectedValue(new Error('not_found'))
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })
    })
  })

  describe('password, totp, passkey-verify, logout, unlink-idp, auth-methods', () => {
    it('password.post.ts validates body and updates session password check', async () => {
      const handler = (await import('../../../../server/api/session/password.post')).default
      globals.readBody.mockResolvedValue({ sessionId: 's1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1', password: 'secret' })
      globals.updateZitadelSession.mockResolvedValue({ sessionToken: 't2' })
      expect(await handler(createMockEvent())).toEqual({ sessionToken: 't2' })
      expect(globals.updateZitadelSession).toHaveBeenCalledWith(expect.anything(), 's1', 't1', {
        password: { password: 'secret' },
      })
    })

    it('totp.post.ts validates body and updates session totp check', async () => {
      const handler = (await import('../../../../server/api/session/totp.post')).default
      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1', code: '123456' })
      globals.updateZitadelSession.mockResolvedValue({ sessionToken: 't2' })
      expect(await handler(createMockEvent())).toEqual({ sessionToken: 't2' })
      expect(globals.updateZitadelSession).toHaveBeenCalledWith(expect.anything(), 's1', 't1', {
        totp: { code: '123456' },
      })
    })

    it('passkey-verify.post.ts validates body and updates session webAuthN check', async () => {
      const handler = (await import('../../../../server/api/session/passkey-verify.post')).default
      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      const cred = { id: 'cred-1' }
      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1', credentialAssertionData: cred })
      globals.updateZitadelSession.mockResolvedValue({ sessionToken: 't2' })
      expect(await handler(createMockEvent())).toEqual({ sessionToken: 't2' })
      expect(globals.updateZitadelSession).toHaveBeenCalledWith(expect.anything(), 's1', 't1', {
        webAuthN: { credentialAssertionData: cred },
      })
    })

    it('logout.post.ts deletes session and returns { success: true }', async () => {
      const handler = (await import('../../../../server/api/session/logout.post')).default
      globals.readBody.mockResolvedValue({})
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ sessionId: 's1', sessionToken: 't1' })
      globals.deleteSession.mockResolvedValue({})
      expect(await handler(createMockEvent())).toEqual({ success: true })
      expect(globals.deleteSession).toHaveBeenCalledWith(expect.anything(), 's1', 't1')
    })

    it('unlink-idp.post.ts validates session user and removes IDP link', async () => {
      const handler = (await import('../../../../server/api/session/unlink-idp.post')).default
      globals.readBody.mockResolvedValue({ sessionId: 's1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({
        sessionId: 's1',
        sessionToken: 't1',
        idpId: 'idp-1',
        linkedUserId: 'ext-1',
      })
      globals.getZitadelSession.mockResolvedValueOnce({ session: { factors: {} } })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })

      globals.getZitadelSession.mockResolvedValueOnce({ session: { factors: { user: { id: 'u1' } } } })
      globals.removeIDPLink.mockResolvedValue({})
      expect(await handler(createMockEvent())).toEqual({ success: true })
      expect(globals.removeIDPLink).toHaveBeenCalledWith(expect.anything(), 'u1', 'idp-1', 'ext-1')
    })

    it('auth-methods.get.ts validates userId query and returns auth methods', async () => {
      const handler = (await import('../../../../server/api/session/auth-methods.get')).default
      globals.getQuery.mockReturnValue({})
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.getQuery.mockReturnValue({ userId: 'u1' })
      globals.listAuthMethods.mockResolvedValue({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSWORD'] })
      expect(await handler(createMockEvent())).toEqual({
        authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSWORD'],
      })
    })
  })
})
