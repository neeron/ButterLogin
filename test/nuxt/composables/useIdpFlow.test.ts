import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { clearNuxtState } from '#imports'
import { useIdpFlow } from '~/composables/useIdpFlow'

const routeMock = vi.hoisted(() => ({
  query: {} as Record<string, any>,
}))

mockNuxtImport('useRoute', () => () => routeMock)

describe('useIdpFlow', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  const originalLocation = window.location

  beforeEach(() => {
    clearNuxtState()
    vi.clearAllMocks()
    routeMock.query = {}
    fetchMock = vi.fn()
    vi.stubGlobal('$fetch', fetchMock)

    Object.defineProperty(window, 'location', {
      value: { origin: 'https://auth.example.com', href: 'https://auth.example.com/login' },
      configurable: true,
      writable: true,
    })
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      configurable: true,
      writable: true,
    })
    vi.unstubAllGlobals()
  })

  it('fetchActiveIdps passes authRequest and organization query params and populates activeIdps', async () => {
    routeMock.query = { authRequest: 'req-1', organization: 'org-1' }
    fetchMock.mockResolvedValue({
      identityProviders: [{ id: 'idp-1', name: 'Google' }],
    })

    const { activeIdps, fetchActiveIdps } = useIdpFlow()
    await fetchActiveIdps()

    expect(fetchMock).toHaveBeenCalledWith('/api/idp/active?authRequest=req-1&organization=org-1')
    expect(activeIdps.value).toEqual([{ id: 'idp-1', name: 'Google' }])
  })

  it('fetchActiveIdps handles errors without throwing', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchMock.mockRejectedValue(new Error('network'))

    const { activeIdps, fetchActiveIdps } = useIdpFlow()
    await expect(fetchActiveIdps()).resolves.toBeUndefined()
    expect(activeIdps.value).toEqual([])
    errSpy.mockRestore()
  })

  it('startIdpLogin constructs callback/failure URLs and redirects via nextStep.authUrl', async () => {
    routeMock.query = { authRequest: 'req-2', organization: 'org-2' }
    fetchMock.mockResolvedValue({
      nextStep: { case: 'authUrl', value: 'https://idp.example.com/authorize' },
    })

    const { startIdpLogin } = useIdpFlow()
    await startIdpLogin('idp-1', 'google', 'sess-1')

    expect(fetchMock).toHaveBeenCalledWith('/api/idp/start', {
      method: 'POST',
      body: {
        idpId: 'idp-1',
        successUrl:
          'https://auth.example.com/idp/google/process?authRequest=req-2&organization=org-2&linkToSessionId=sess-1',
        failureUrl:
          'https://auth.example.com/idp/google/failure?authRequest=req-2&organization=org-2&linkToSessionId=sess-1',
      },
    })
    expect(window.location.href).toBe('https://idp.example.com/authorize')
  })

  it('startIdpLogin supports legacy authUrl field and sets error on failure', async () => {
    fetchMock.mockResolvedValueOnce({ authUrl: 'https://idp.example.com/legacy' })
    const { startIdpLogin } = useIdpFlow()
    await startIdpLogin('idp-1')
    expect(window.location.href).toBe('https://idp.example.com/legacy')

    fetchMock.mockResolvedValueOnce({})
    await startIdpLogin('idp-1')
    const errorState = useState<any>('auth-error')
    expect(errorState.value.message).toBe('Failed to start IDP login flow')

    fetchMock.mockRejectedValueOnce({ statusCode: 502, statusMessage: 'Bad Gateway' })
    await startIdpLogin('idp-1')
    expect(errorState.value).toEqual({ message: 'Bad Gateway', code: '502' })
    expect(useState<boolean>('auth-loading').value).toBe(false)
  })
})
