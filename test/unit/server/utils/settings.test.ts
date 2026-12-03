import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setupNitroGlobals, createMockEvent } from '../../../helpers/nitro'
import {
  resolveOrgId,
  getLoginSettings,
  getPasswordComplexitySettings,
} from '../../../../server/utils/zitadel/settings'

describe('server/utils/zitadel/settings', () => {
  const settingsClient = {
    getLoginSettings: vi.fn(),
    getPasswordComplexitySettings: vi.fn(),
  }
  const getAuthRequestMock = vi.fn()
  const getDefaultOrgMock = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    setupNitroGlobals({
      getZitadelClient: vi.fn(async () => settingsClient),
      makeReqCtx: vi.fn((orgId?: string) => (orgId ? { orgId } : { instance: true })),
      sanitizeResponse: vi.fn((x) => {
        if (x === null || x === undefined) return x
        if (typeof x === 'bigint') return x.toString()
        if (typeof x !== 'object') return x
        const out: any = {}
        for (const k of Object.keys(x)) {
          const v = x[k]
          out[k] = typeof v === 'bigint' ? v.toString() : v
        }
        return out
      }),
      getAuthRequest: getAuthRequestMock,
      getDefaultOrg: getDefaultOrgMock,
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('resolveOrgId', () => {
    it('returns explicitOrgId first without calling authRequest or defaultOrg', async () => {
      const org = await resolveOrgId(createMockEvent(), 'auth-1', 'org-explicit')
      expect(org).toBe('org-explicit')
      expect(getAuthRequestMock).not.toHaveBeenCalled()
      expect(getDefaultOrgMock).not.toHaveBeenCalled()
    })

    it('resolves from authRequestId, falling back to getDefaultOrg on error or missing owner', async () => {
      getAuthRequestMock.mockResolvedValueOnce({
        authRequest: { creationDetails: { resourceOwner: 'org-auth' } },
      })
      expect(await resolveOrgId(createMockEvent(), 'auth-1')).toBe('org-auth')

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      getAuthRequestMock.mockRejectedValueOnce(new Error('fail'))
      getDefaultOrgMock.mockResolvedValueOnce('org-default')
      expect(await resolveOrgId(createMockEvent(), 'auth-1')).toBe('org-default')
      warnSpy.mockRestore()
    })
  })

  describe('getLoginSettings', () => {
    it('returns org settings when available and falls back to instance settings on error or missing', async () => {
      settingsClient.getLoginSettings.mockResolvedValueOnce({
        settings: { allowUsernamePassword: true },
      })
      expect(await getLoginSettings(createMockEvent(), undefined, 'org-1')).toEqual({
        allowUsernamePassword: true,
      })

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      settingsClient.getLoginSettings
        .mockRejectedValueOnce(new Error('org fail'))
        .mockResolvedValueOnce({ settings: { allowUsernamePassword: false } })
      expect(await getLoginSettings(createMockEvent(), undefined, 'org-1')).toEqual({
        allowUsernamePassword: false,
      })
      warnSpy.mockRestore()
    })
  })

  describe('getPasswordComplexitySettings', () => {
    it('coerces bigint minLength and boolean flags from org settings', async () => {
      settingsClient.getPasswordComplexitySettings.mockResolvedValueOnce({
        settings: {
          minLength: 12n,
          requiresUppercase: 1,
          requiresLowercase: true,
          requiresNumber: false,
          requiresSymbol: 0,
        },
      })

      const res = await getPasswordComplexitySettings(createMockEvent(), undefined, 'org-1')
      expect(res).toEqual({
        minLength: 12,
        requiresUppercase: true,
        requiresLowercase: true,
        requiresNumber: false,
        requiresSymbol: false,
      })
    })

    it('falls back to instance settings and returns null when both are empty', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
      settingsClient.getPasswordComplexitySettings
        .mockRejectedValueOnce(new Error('org fail'))
        .mockResolvedValueOnce({ settings: null })

      expect(await getPasswordComplexitySettings(createMockEvent(), undefined, 'org-1')).toBeNull()
      warnSpy.mockRestore()
    })
  })
})
