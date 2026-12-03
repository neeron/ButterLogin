import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setupNitroGlobals, createMockEvent } from '../../../helpers/nitro'
import {
  finalizeAuth,
  getAuthRequest,
  finalizeSamlAuth,
  getSamlRequest,
} from '../../../../server/utils/zitadel/oidc'

describe('server/utils/zitadel/oidc', () => {
  const mockClient = {
    createCallback: vi.fn(),
    getAuthRequest: vi.fn(),
    createResponse: vi.fn(),
    getSAMLRequest: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
    setupNitroGlobals({
      getZitadelClient: vi.fn(async () => mockClient),
      sanitizeResponse: vi.fn((x) => x),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('finalizeAuth calls createCallback with session callbackKind', async () => {
    mockClient.createCallback.mockResolvedValue({ callbackUrl: 'https://app.example/cb' })
    const event = createMockEvent()

    const res = await finalizeAuth(event, 'auth-1', 'sess-1', 'tok-1')
    expect(res).toEqual({ callbackUrl: 'https://app.example/cb' })
    expect(mockClient.createCallback).toHaveBeenCalledWith({
      authRequestId: 'auth-1',
      callbackKind: {
        case: 'session',
        value: { sessionId: 'sess-1', sessionToken: 'tok-1' },
      },
    })
  })

  it('getAuthRequest calls getAuthRequest with authRequestId', async () => {
    mockClient.getAuthRequest.mockResolvedValue({ authRequest: { id: 'auth-1' } })
    const event = createMockEvent()

    const res = await getAuthRequest(event, 'auth-1')
    expect(res).toEqual({ authRequest: { id: 'auth-1' } })
    expect(mockClient.getAuthRequest).toHaveBeenCalledWith({ authRequestId: 'auth-1' })
  })

  it('finalizeSamlAuth calls createResponse with samlRequestId and session', async () => {
    mockClient.createResponse.mockResolvedValue({ url: 'https://sp.example/acs' })
    const event = createMockEvent()

    const res = await finalizeSamlAuth(event, 'saml-1', 'sess-1', 'tok-1')
    expect(res).toEqual({ url: 'https://sp.example/acs' })
    expect(mockClient.createResponse).toHaveBeenCalledWith({
      samlRequestId: 'saml-1',
      session: { sessionId: 'sess-1', sessionToken: 'tok-1' },
    })
  })

  it('getSamlRequest calls getSAMLRequest with samlRequestId', async () => {
    mockClient.getSAMLRequest.mockResolvedValue({ samlRequest: { id: 'saml-1' } })
    const event = createMockEvent()

    const res = await getSamlRequest(event, 'saml-1')
    expect(res).toEqual({ samlRequest: { id: 'saml-1' } })
    expect(mockClient.getSAMLRequest).toHaveBeenCalledWith({ samlRequestId: 'saml-1' })
  })
})
