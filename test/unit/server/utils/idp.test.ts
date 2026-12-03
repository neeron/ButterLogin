import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setupNitroGlobals, createMockEvent } from '../../../helpers/nitro'
import {
  getActiveIdentityProviders,
  getIDPByID,
  getDefaultOrg,
} from '../../../../server/utils/zitadel/idp'

describe('server/utils/zitadel/idp', () => {
  const settingsClient = {
    getActiveIdentityProviders: vi.fn(),
  }
  const idpClient = {
    getIDPByID: vi.fn(),
  }
  const orgClient = {
    listOrganizations: vi.fn(),
  }
  const getAuthRequestMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    setupNitroGlobals({
      getZitadelClient: vi.fn(async (svc: any) => {
        if (svc?.typeName?.includes('SettingsService')) return settingsClient
        if (svc?.typeName?.includes('IdentityProviderService')) return idpClient
        if (svc?.typeName?.includes('OrganizationService')) return orgClient
        return settingsClient
      }),
      makeReqCtx: vi.fn((orgId?: string) => (orgId ? { orgId } : { instance: true })),
      sanitizeResponse: vi.fn((x) => x),
      getAuthRequest: getAuthRequestMock,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('getDefaultOrg', () => {
    it('returns first organization id when present', async () => {
      orgClient.listOrganizations.mockResolvedValue({ result: [{ id: 'org-default' }] })
      const res = await getDefaultOrg(createMockEvent())
      expect(res).toBe('org-default')
    })

    it('returns undefined when result is empty or call throws', async () => {
      orgClient.listOrganizations.mockResolvedValue({ result: [] })
      expect(await getDefaultOrg(createMockEvent())).toBeUndefined()

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      orgClient.listOrganizations.mockRejectedValue(new Error('network'))
      expect(await getDefaultOrg(createMockEvent())).toBeUndefined()
      warnSpy.mockRestore()
    })
  })

  describe('getActiveIdentityProviders', () => {
    it('uses explicitOrgId and merges instance and org IDPs with org overriding matching id', async () => {
      settingsClient.getActiveIdentityProviders
        .mockResolvedValueOnce({
          identityProviders: [
            { id: 'idp-1', name: 'Org Google' },
            { id: 'idp-2', name: 'Org GitHub' },
          ],
        })
        .mockResolvedValueOnce({
          identityProviders: [
            { id: 'idp-1', name: 'Instance Google' },
            { id: 'idp-3', name: 'Instance Apple' },
          ],
        })

      const res = await getActiveIdentityProviders(createMockEvent(), 'auth-1', 'org-explicit')
      expect(getAuthRequestMock).not.toHaveBeenCalled()
      expect(res.identityProviders).toEqual([
        { id: 'idp-1', name: 'Org Google' },
        { id: 'idp-3', name: 'Instance Apple' },
        { id: 'idp-2', name: 'Org GitHub' },
      ])
    })

    it('resolves org from authRequestId when explicitOrgId is omitted', async () => {
      getAuthRequestMock.mockResolvedValue({
        authRequest: { creationDetails: { resourceOwner: 'org-from-auth' } },
      })
      settingsClient.getActiveIdentityProviders.mockResolvedValue({ identityProviders: [] })

      await getActiveIdentityProviders(createMockEvent(), 'auth-1')
      expect(getAuthRequestMock).toHaveBeenCalledWith(expect.anything(), 'auth-1')
      expect(settingsClient.getActiveIdentityProviders).toHaveBeenCalledWith({
        ctx: { orgId: 'org-from-auth' },
      })
    })

    it('falls back to default org and gracefully degrades when IDP calls fail', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      getAuthRequestMock.mockRejectedValue(new Error('auth req failed'))
      orgClient.listOrganizations.mockResolvedValue({ result: [{ id: 'org-default' }] })
      settingsClient.getActiveIdentityProviders
        .mockRejectedValueOnce(new Error('org idps failed'))
        .mockRejectedValueOnce(new Error('instance idps failed'))

      const res = await getActiveIdentityProviders(createMockEvent(), 'auth-1')
      expect(res).toEqual({ identityProviders: [], details: {} })
      warnSpy.mockRestore()
    })
  })

  describe('getIDPByID', () => {
    it('returns sanitized res.idp', async () => {
      idpClient.getIDPByID.mockResolvedValue({ idp: { id: 'idp-1', name: 'Google' } })
      const res = await getIDPByID(createMockEvent(), 'idp-1')
      expect(res).toEqual({ id: 'idp-1', name: 'Google' })
      expect(idpClient.getIDPByID).toHaveBeenCalledWith({ id: 'idp-1' })
    })
  })
})
