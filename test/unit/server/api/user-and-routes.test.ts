import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setupNitroGlobals, createMockEvent, createDefaultRuntimeConfig } from '../../../helpers/nitro'

const userUtilsMock = {
  registerPasskey: vi.fn(),
  listPasskeys: vi.fn(),
  verifyPasskeyRegistration: vi.fn(),
  removePasskey: vi.fn(),
  changePassword: vi.fn(),
}

vi.mock('../../../../server/utils/zitadel/user', () => userUtilsMock)

describe('server/api/user/*, idp/*, settings/*, and server/routes/*', () => {
  const originalEnv = { ...process.env }
  let globals: Record<string, any>

  beforeEach(() => {
    vi.clearAllMocks()
    process.env = { ...originalEnv }
    delete process.env.APP_DOMAIN
    globals = setupNitroGlobals({
      getLoginSettings: vi.fn(),
      getPasswordComplexitySettings: vi.fn(),
      searchUsers: vi.fn(),
      requestPasswordReset: vi.fn(),
      setUserPassword: vi.fn(),
      getZitadelSession: vi.fn(),
      listAuthMethods: vi.fn(),
      getActiveIdentityProviders: vi.fn(),
      startIdentityProviderIntent: vi.fn(),
    })
  })

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.unstubAllGlobals()
  })

  describe('user/password-reset.post.ts', () => {
    it('throws 400 when both userId and loginName are missing', async () => {
      const handler = (await import('../../../../server/api/user/password-reset.post')).default
      globals.readBody.mockResolvedValue({ loginName: '   ' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
    })

    it('throws 403 when policy disables password reset', async () => {
      const handler = (await import('../../../../server/api/user/password-reset.post')).default
      globals.readBody.mockResolvedValue({ loginName: 'alice' })
      globals.getLoginSettings.mockResolvedValue({ hidePasswordReset: true })

      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })
    })

    it('returns neutral { success: true } without calling requestPasswordReset if user lookup is not unique', async () => {
      const handler = (await import('../../../../server/api/user/password-reset.post')).default
      globals.readBody.mockResolvedValue({ loginName: 'unknown' })
      globals.getLoginSettings.mockResolvedValue({ allowUsernamePassword: true })
      globals.searchUsers.mockResolvedValue({ result: [] })

      expect(await handler(createMockEvent())).toEqual({ success: true })
      expect(globals.requestPasswordReset).not.toHaveBeenCalled()
    })

    it('builds unencoded Go template URL with proto, baseURL, and extra params', async () => {
      const handler = (await import('../../../../server/api/user/password-reset.post')).default
      globals.readBody.mockResolvedValue({
        loginName: 'alice',
        requestId: 'req-1',
        samlRequest: 'saml-1',
      })
      globals.getLoginSettings.mockResolvedValue({ allowUsernamePassword: true })
      globals.searchUsers.mockResolvedValue({
        result: [{ id: 'u-1', preferredLoginName: 'alice@example.com' }],
      })
      globals.useRuntimeConfig.mockReturnValue({
        ...createDefaultRuntimeConfig(),
        app: { baseURL: '/auth/' },
      })
      globals.requestPasswordReset.mockResolvedValue({})

      const res = await handler(
        createMockEvent({
          headers: {
            host: 'auth.example.com',
            'x-forwarded-proto': 'https',
          },
        })
      )
      expect(res).toEqual({ success: true })
      expect(globals.requestPasswordReset).toHaveBeenCalledWith(
        expect.anything(),
        'u-1',
        'https://auth.example.com/auth/password/set?userId={{.UserID}}&code={{.Code}}&organization={{.OrgID}}&requestId=req-1&samlRequest=saml-1&loginName=alice%40example.com'
      )
    })
  })

  describe('user/password-set.post.ts', () => {
    it('validates newPassword, user resolution, and code/initial requirements', async () => {
      const handler = (await import('../../../../server/api/user/password-set.post')).default

      globals.readBody.mockResolvedValue({})
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ newPassword: 'pw' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ userId: 'u-1', newPassword: 'pw' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })
    })

    it('sets password with verification code', async () => {
      const handler = (await import('../../../../server/api/user/password-set.post')).default
      globals.readBody.mockResolvedValue({ loginName: 'alice', code: ' 123456 ', newPassword: 'NewPassword1!' })
      globals.searchUsers.mockResolvedValue({ result: [{ id: 'u-1' }] })
      globals.setUserPassword.mockResolvedValue({})

      expect(await handler(createMockEvent())).toEqual({ success: true })
      expect(globals.setUserPassword).toHaveBeenCalledWith(expect.anything(), 'u-1', 'NewPassword1!', '123456')
    })

    it('enforces session ownership and no existing password for initial setup', async () => {
      const handler = (await import('../../../../server/api/user/password-set.post')).default

      // Missing session -> 403
      globals.readBody.mockResolvedValue({ userId: 'u-1', newPassword: 'pw', initial: true })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })

      // Mismatched session user -> 403
      globals.readBody.mockResolvedValue({
        userId: 'u-1',
        newPassword: 'pw',
        initial: true,
        sessionId: 's1',
        sessionToken: 't1',
      })
      globals.getZitadelSession.mockResolvedValue({ session: { factors: { user: { id: 'u-other' } } } })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })

      // Already has password -> 403
      globals.getZitadelSession.mockResolvedValue({ session: { factors: { user: { id: 'u-1' } } } })
      globals.listAuthMethods.mockResolvedValue({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSWORD'] })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })

      // Valid initial setup
      globals.listAuthMethods.mockResolvedValue({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_IDP'] })
      globals.setUserPassword.mockResolvedValue({})
      expect(await handler(createMockEvent())).toEqual({ success: true })
      expect(globals.setUserPassword).toHaveBeenCalledWith(expect.anything(), 'u-1', 'pw')
    })
  })

  describe('user passkey & password-change endpoints', () => {
    it('passkey-register.post.ts resolves domain and calls registerPasskey', async () => {
      const handler = (await import('../../../../server/api/user/passkey-register.post')).default
      globals.readBody.mockResolvedValue({})
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      process.env.APP_DOMAIN = 'auth.example.com'
      globals.readBody.mockResolvedValue({ userId: 'u-1' })
      userUtilsMock.registerPasskey.mockResolvedValue({ passkeyId: 'pk-1' })
      expect(await handler(createMockEvent())).toEqual({ passkeyId: 'pk-1' })
      expect(userUtilsMock.registerPasskey).toHaveBeenCalledWith(expect.anything(), 'u-1', 'auth.example.com')
    })

    it('passkeys.get.ts, passkey-register-verify.post.ts, passkey-remove.post.ts, password-change.post.ts', async () => {
      const passkeysGet = (await import('../../../../server/api/user/passkeys.get')).default
      globals.getQuery.mockReturnValue({ userId: 'u-1' })
      userUtilsMock.listPasskeys.mockResolvedValue({ result: [] })
      expect(await passkeysGet(createMockEvent())).toEqual({ result: [] })

      const verifyPost = (await import('../../../../server/api/user/passkey-register-verify.post')).default
      globals.readBody.mockResolvedValue({
        userId: 'u-1',
        passkeyId: 'pk-1',
        publicKeyCredential: { id: 'c1' },
        passkeyName: 'Laptop',
      })
      userUtilsMock.verifyPasskeyRegistration.mockResolvedValue({ details: {} })
      expect(await verifyPost(createMockEvent())).toEqual({ details: {} })

      const removePost = (await import('../../../../server/api/user/passkey-remove.post')).default
      globals.readBody.mockResolvedValue({ userId: 'u-1', passkeyId: 'pk-1' })
      userUtilsMock.removePasskey.mockResolvedValue({ details: {} })
      expect(await removePost(createMockEvent())).toEqual({ details: {} })

      const changePost = (await import('../../../../server/api/user/password-change.post')).default
      userUtilsMock.changePassword.mockResolvedValue({ details: {} })
      expect(
        await changePost(
          createMockEvent({
            method: 'POST',
            body: { userId: 'u-1', currentPassword: 'old', newPassword: 'new' },
          })
        )
      ).toEqual({ success: true, details: {} })
    })
  })

  describe('idp/*, settings/*, and health routes', () => {
    it('idp/active.get.ts and idp/start.post.ts delegate properly', async () => {
      const activeGet = (await import('../../../../server/api/idp/active.get')).default
      globals.getQuery.mockReturnValue({ authRequest: 'a1', organization: 'org-1' })
      globals.getActiveIdentityProviders.mockResolvedValue({ identityProviders: [] })
      expect(await activeGet(createMockEvent())).toEqual({ identityProviders: [] })
      expect(globals.getActiveIdentityProviders).toHaveBeenCalledWith(expect.anything(), 'a1', 'org-1')

      const startPost = (await import('../../../../server/api/idp/start.post')).default
      globals.readBody.mockResolvedValue({ idpId: 'idp-1' })
      await expect(startPost(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({
        idpId: 'idp-1',
        successUrl: 'https://ok',
        failureUrl: 'https://fail',
      })
      globals.startIdentityProviderIntent.mockResolvedValue({ authUrl: 'https://idp' })
      expect(await startPost(createMockEvent())).toEqual({ authUrl: 'https://idp' })
    })

    it('settings/login.get.ts and settings/password-complexity.get.ts support query aliases', async () => {
      const loginGet = (await import('../../../../server/api/settings/login.get')).default
      globals.getQuery.mockReturnValue({ requestId: 'r1', orgId: 'o1' })
      globals.getLoginSettings.mockResolvedValue({ allowRegister: true })
      expect(await loginGet(createMockEvent())).toEqual({ settings: { allowRegister: true } })
      expect(globals.getLoginSettings).toHaveBeenCalledWith(expect.anything(), 'r1', 'o1')

      const pwGet = (await import('../../../../server/api/settings/password-complexity.get')).default
      globals.getQuery.mockReturnValue({ authRequest: 'a1', organization: 'o2' })
      globals.getPasswordComplexitySettings.mockResolvedValue({ minLength: 8 })
      expect(await pwGet(createMockEvent())).toEqual({ settings: { minLength: 8 } })
      expect(globals.getPasswordComplexitySettings).toHaveBeenCalledWith(expect.anything(), 'a1', 'o2')
    })

    it('healthy.get.ts and ready.get.ts return OK', async () => {
      const healthy = (await import('../../../../server/routes/healthy.get')).default
      const ready = (await import('../../../../server/routes/ready.get')).default
      expect(healthy(createMockEvent())).toBe('OK')
      expect(ready(createMockEvent())).toBe('OK')
    })
  })
})
