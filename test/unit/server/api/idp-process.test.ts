import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setupNitroGlobals, createMockEvent } from '../../../helpers/nitro'

describe('server/api/session/idp-process & idp-register', () => {
  let globals: Record<string, any>

  beforeEach(() => {
    vi.clearAllMocks()
    globals = setupNitroGlobals({
      retrieveIdentityProviderIntent: vi.fn(),
      getIDPByID: vi.fn(),
      getZitadelSession: vi.fn(),
      addIDPLink: vi.fn(),
      updateHuman: vi.fn(),
      createSession: vi.fn(),
      searchUsers: vi.fn(),
      getDefaultOrg: vi.fn(),
      addHuman: vi.fn(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('idp-process.post.ts', () => {
    it('validates body params, intent idpInformation, and IDP existence', async () => {
      const handler = (await import('../../../../server/api/session/idp-process.post')).default

      globals.readBody.mockResolvedValue({ id: 'i1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({ id: 'i1', token: 't1', provider: 'google' })
      globals.retrieveIdentityProviderIntent.mockResolvedValue({})
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.retrieveIdentityProviderIntent.mockResolvedValue({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
      })
      globals.getIDPByID.mockResolvedValue(null)
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 404 })
    })

    it('CASE 1 (Explicit Linking): validates cookie, session match, owner, and links IDP', async () => {
      const handler = (await import('../../../../server/api/session/idp-process.post')).default
      globals.readBody.mockResolvedValue({
        id: 'i1',
        token: 't1',
        provider: 'google',
        sessionId: 'sess-1',
      })
      globals.retrieveIdentityProviderIntent.mockResolvedValue({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
        userId: null,
      })
      globals.getIDPByID.mockResolvedValue({ id: 'idp-1', config: { options: {} } })

      // Missing cookie -> 401
      globals.getCookie.mockReturnValue(undefined)
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })

      // Invalid JSON cookie -> 401
      globals.getCookie.mockReturnValue('not-json')
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })

      // Mismatched sessionId -> 403
      globals.getCookie.mockReturnValue(encodeURIComponent(JSON.stringify({ sessionId: 'other', sessionToken: 'st' })))
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 403 })

      // Missing verifiedUserId -> 401
      globals.getCookie.mockReturnValue(encodeURIComponent(JSON.stringify({ sessionId: 'sess-1', sessionToken: 'st' })))
      globals.getZitadelSession.mockResolvedValue({ session: { factors: {} } })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 401 })

      // Already linked to different user -> 400
      globals.retrieveIdentityProviderIntent.mockResolvedValueOnce({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
        userId: 'other-user',
      })
      globals.getZitadelSession.mockResolvedValue({ session: { factors: { user: { id: 'u-1' } } } })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      // Happy path linking
      globals.getZitadelSession.mockResolvedValue({ session: { factors: { user: { id: 'u-1' } } } })
      globals.addIDPLink.mockResolvedValue({})
      const res = await handler(createMockEvent())
      expect(globals.addIDPLink).toHaveBeenCalledWith(expect.anything(), 'u-1', 'idp-1', 'ext-1', 'alice')
      expect(res).toEqual({
        redirect: 'session',
        sessionId: 'sess-1',
        sessionToken: 'st',
        session: { factors: { user: { id: 'u-1' } } },
      })
    })

    it('CASE 2 (Existing User): updates profile if isAutoUpdate and creates session', async () => {
      const handler = (await import('../../../../server/api/session/idp-process.post')).default
      globals.readBody.mockResolvedValue({ id: 'i1', token: 't1', provider: 'google' })
      globals.retrieveIdentityProviderIntent.mockResolvedValue({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
        userId: 'u-1',
        updateHumanUser: { profile: { givenName: 'Alice' }, email: { email: 'a@b.c' }, phone: {} },
      })
      globals.getIDPByID.mockResolvedValue({ id: 'idp-1', config: { options: { isAutoUpdate: true } } })
      globals.updateHuman.mockRejectedValue(new Error('update ignored'))
      globals.createSession.mockResolvedValue({ sessionId: 's-1', sessionToken: 'st-1' })
      globals.getZitadelSession.mockResolvedValue({ session: { id: 's-1' } })

      const res = await handler(createMockEvent())
      expect(globals.updateHuman).toHaveBeenCalledTimes(1)
      expect(globals.createSession).toHaveBeenCalledWith(expect.anything(), null, 'u-1', 'i1', 't1')
      expect(res).toEqual({
        redirect: 'session',
        sessionId: 's-1',
        sessionToken: 'st-1',
        session: { id: 's-1' },
      })
    })

    it('CASE 3 (Auto-linking): links by verified email (1) or username (2)', async () => {
      const handler = (await import('../../../../server/api/session/idp-process.post')).default
      globals.readBody.mockResolvedValue({ id: 'i1', token: 't1', provider: 'google' })

      // Unverified email with autoLinking = 1 should NOT search/link
      globals.retrieveIdentityProviderIntent.mockResolvedValue({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
        addHumanUser: { email: { email: 'a@b.c', verification: { case: 'isVerified', value: false } } },
      })
      globals.getIDPByID.mockResolvedValue({ id: 'idp-1', config: { options: { autoLinking: 1 } } })
      expect(await handler(createMockEvent())).toEqual({ redirect: 'account-not-found' })
      expect(globals.searchUsers).not.toHaveBeenCalled()

      // Verified email with autoLinking = 1 links & creates session
      globals.retrieveIdentityProviderIntent.mockResolvedValue({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
        addHumanUser: { email: { email: 'a@b.c', verification: { case: 'isVerified', value: true } } },
      })
      globals.searchUsers.mockResolvedValue({ result: [{ id: 'u-found' }] })
      globals.addIDPLink.mockResolvedValue({})
      globals.createSession.mockResolvedValue({ sessionId: 's-2', sessionToken: 'st-2' })
      globals.getZitadelSession.mockResolvedValue({ session: { id: 's-2' } })

      const res1 = await handler(createMockEvent())
      expect(globals.searchUsers).toHaveBeenCalledWith(expect.anything(), 'a@b.c')
      expect(globals.addIDPLink).toHaveBeenCalledWith(expect.anything(), 'u-found', 'idp-1', 'ext-1', 'alice')
      expect(res1.redirect).toBe('session')

      // autoLinking = 2 links by userName
      globals.getIDPByID.mockResolvedValue({ id: 'idp-1', config: { options: { autoLinking: 2 } } })
      const res2 = await handler(createMockEvent())
      expect(globals.searchUsers).toHaveBeenCalledWith(expect.anything(), 'alice')
      expect(res2.redirect).toBe('session')
    })

    it('CASE 4 (Auto-creation): redirects to complete-registration when profile incomplete, or creates user', async () => {
      const handler = (await import('../../../../server/api/session/idp-process.post')).default
      globals.readBody.mockResolvedValue({ id: 'i1', token: 't1', provider: 'google' })
      globals.getIDPByID.mockResolvedValue({ id: 'idp-1', config: { options: { isAutoCreation: true } } })

      // Incomplete profile
      globals.retrieveIdentityProviderIntent.mockResolvedValue({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
        addHumanUser: { profile: { givenName: 'Alice' } },
      })
      const incomplete = await handler(createMockEvent())
      expect(incomplete.redirect).toBe('complete-registration')

      // Complete profile -> resolves default org & creates user
      globals.retrieveIdentityProviderIntent.mockResolvedValue({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
        addHumanUser: { profile: { givenName: 'Alice', familyName: 'Smith' } },
      })
      globals.getDefaultOrg.mockResolvedValue('org-def')
      globals.addHuman.mockResolvedValue({ userId: 'u-new' })
      globals.createSession.mockResolvedValue({ sessionId: 's-new', sessionToken: 'st-new' })
      globals.getZitadelSession.mockResolvedValue({ session: { id: 's-new' } })

      const complete = await handler(createMockEvent())
      expect(globals.addHuman).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          organization: { org: { case: 'orgId', value: 'org-def' } },
        })
      )
      expect(complete.redirect).toBe('session')
    })

    it('CASE 5 (Manual creation) & CASE 6 (Not found)', async () => {
      const handler = (await import('../../../../server/api/session/idp-process.post')).default
      globals.readBody.mockResolvedValue({ id: 'i1', token: 't1', provider: 'google' })
      globals.retrieveIdentityProviderIntent.mockResolvedValue({
        idpInformation: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
        addHumanUser: { profile: {} },
      })

      globals.getIDPByID.mockResolvedValue({ id: 'idp-1', config: { options: { isCreationAllowed: true } } })
      expect((await handler(createMockEvent())).redirect).toBe('complete-registration')

      globals.getIDPByID.mockResolvedValue({ id: 'idp-1', config: { options: {} } })
      expect(await handler(createMockEvent())).toEqual({ redirect: 'account-not-found' })
    })
  })

  describe('idp-register.post.ts', () => {
    it('validates required params and creates user, links IDP, and creates session', async () => {
      const handler = (await import('../../../../server/api/session/idp-register.post')).default

      globals.readBody.mockResolvedValue({ id: 'i1' })
      await expect(handler(createMockEvent())).rejects.toMatchObject({ statusCode: 400 })

      globals.readBody.mockResolvedValue({
        id: 'i1',
        token: 't1',
        idpId: 'idp-1',
        idpUserId: 'ext-1',
        idpUserName: 'alice',
        givenName: 'Alice',
        familyName: 'Smith',
        email: 'alice@example.com',
      })
      globals.getDefaultOrg.mockResolvedValue('org-1')
      globals.addHuman.mockResolvedValue({ userId: 'u-reg' })
      globals.addIDPLink.mockResolvedValue({})
      globals.createSession.mockResolvedValue({ sessionId: 's-reg', sessionToken: 'st-reg' })
      globals.getZitadelSession.mockResolvedValue({ session: { id: 's-reg' } })

      const res = await handler(createMockEvent())
      expect(globals.addHuman).toHaveBeenCalledWith(expect.anything(), {
        username: 'alice@example.com',
        profile: { givenName: 'Alice', familyName: 'Smith' },
        email: { email: 'alice@example.com', verification: { case: 'isVerified', value: true } },
        organization: { org: { case: 'orgId', value: 'org-1' } },
      })
      expect(globals.addIDPLink).toHaveBeenCalledWith(expect.anything(), 'u-reg', 'idp-1', 'ext-1', 'alice')
      expect(globals.createSession).toHaveBeenCalledWith(expect.anything(), null, 'u-reg', 'i1', 't1')
      expect(res).toEqual({
        redirect: 'session',
        sessionId: 's-reg',
        sessionToken: 'st-reg',
        session: { id: 's-reg' },
      })
    })
  })
})
