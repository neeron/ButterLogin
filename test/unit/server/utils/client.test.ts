import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { generateKeyPairSync } from 'node:crypto'
import { setupNitroGlobals, createMockEvent, createDefaultRuntimeConfig } from '../../../helpers/nitro'

const createConnectTransportMock = vi.fn(() => ({ mockTransport: true }))
const createClientMock = vi.fn(() => ({ mockClient: true }))
const createClientForMock = vi.fn(() => createClientMock)
const newSystemTokenMock = vi.fn(async () => 'signed-jwt-token')
const existsSyncMock = vi.fn(() => false)
const readFileSyncMock = vi.fn()

vi.mock('@connectrpc/connect-node', () => ({
  createConnectTransport: createConnectTransportMock,
}))

vi.mock('@zitadel/client', () => ({
  createClientFor: createClientForMock,
}))

vi.mock('@zitadel/client/node', () => ({
  newSystemToken: newSystemTokenMock,
}))

vi.mock('node:fs', () => ({
  existsSync: existsSyncMock,
  readFileSync: readFileSyncMock,
}))

describe('server/utils/zitadel/client', () => {
  const originalEnv = { ...process.env }

  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    process.env = { ...originalEnv }
    delete process.env.ZITADEL_API_URL
    delete process.env.ZITADEL_DOMAIN
    delete process.env.ZITADEL_SERVICE_USER_TOKEN
    delete process.env.ZITADEL_SERVICE_USER_KEY_FILE
    delete process.env.ZITADEL_LOGINCLIENT_KEYFILE
    delete process.env.ZITADEL_EXTERNALDOMAIN
    delete process.env.APP_DOMAIN
    delete process.env.AUDIENCE
    delete process.env.CUSTOM_REQUEST_HEADERS
    delete process.env.ZITADEL_CLIENT_ID
    existsSyncMock.mockReturnValue(false)
    setupNitroGlobals()
  })

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  async function importClient() {
    return await import('../../../../server/utils/zitadel/client')
  }

  describe('makeReqCtx', () => {
    it('returns instance context when orgId is omitted', async () => {
      const { makeReqCtx } = await importClient()
      expect(makeReqCtx()).toEqual({
        $typeName: 'zitadel.object.v2.RequestContext',
        resourceOwner: { case: 'instance', value: true },
      })
    })

    it('returns orgId context when orgId is provided', async () => {
      const { makeReqCtx } = await importClient()
      expect(makeReqCtx('org-123')).toEqual({
        $typeName: 'zitadel.object.v2.RequestContext',
        resourceOwner: { case: 'orgId', value: 'org-123' },
      })
    })
  })

  describe('sanitizeResponse', () => {
    it('handles primitives, null, undefined, bigints, arrays, and nested objects', async () => {
      const { sanitizeResponse } = await importClient()
      expect(sanitizeResponse(null)).toBeNull()
      expect(sanitizeResponse(undefined)).toBeUndefined()
      expect(sanitizeResponse('hello')).toBe('hello')
      expect(sanitizeResponse(42)).toBe(42)
      expect(sanitizeResponse(true)).toBe(true)
      expect(sanitizeResponse(12345678901234567890n)).toBe('12345678901234567890')
      expect(
        sanitizeResponse({
          id: 99n,
          nested: { count: 5n, label: 'ok' },
          items: [1n, { subId: 2n }],
        })
      ).toEqual({
        id: '99',
        nested: { count: '5', label: 'ok' },
        items: ['1', { subId: '2' }],
      })
    })
  })

  describe('getZitadelConfig', () => {
    it('resolves env precedence and parses CUSTOM_REQUEST_HEADERS', async () => {
      process.env.ZITADEL_DOMAIN = 'https://domain.example'
      process.env.ZITADEL_API_URL = 'https://api.example'
      process.env.ZITADEL_SERVICE_USER_KEY_FILE = '/path/key.json'
      process.env.ZITADEL_LOGINCLIENT_KEYFILE = '/path/helm-key.json'
      process.env.APP_DOMAIN = 'app.example'
      process.env.ZITADEL_EXTERNALDOMAIN = 'ext.example'
      process.env.AUDIENCE = 'https://aud.example'
      process.env.CUSTOM_REQUEST_HEADERS = ' X-Custom-One : val1 , X-Two : val2 , malformed '

      const { getZitadelConfig } = await importClient()
      expect(getZitadelConfig()).toEqual({
        domain: 'https://api.example',
        token: '',
        keyFile: '/path/helm-key.json',
        externalDomain: 'ext.example',
        audience: 'https://aud.example',
        customHeaders: {
          'X-Custom-One': 'val1',
          'X-Two': 'val2',
        },
      })
    })

    it('falls back to runtimeConfig when env vars are unset', async () => {
      setupNitroGlobals({
        useRuntimeConfig: vi.fn(() => ({
          ...createDefaultRuntimeConfig(),
          zitadelDomain: 'https://rt.example',
          zitadelServiceUserToken: 'rt-token',
          zitadelServiceUserKeyFile: '/rt/key.pem',
        })),
      })

      const { getZitadelConfig } = await importClient()
      expect(getZitadelConfig()).toMatchObject({
        domain: 'https://rt.example',
        token: 'rt-token',
        keyFile: '/rt/key.pem',
      })
    })

    it('parses /.env-file/.env and interpolates ${VAR} placeholders', async () => {
      process.env.BASE_HOST = 'auth.internal'
      existsSyncMock.mockImplementation((p: any) => p === '/.env-file/.env')
      readFileSyncMock.mockReturnValue(
        'ZITADEL_DOMAIN="https://${BASE_HOST}"\nZITADEL_SERVICE_USER_TOKEN=pat-from-file\n'
      )

      const { getZitadelConfig } = await importClient()
      expect(getZitadelConfig()).toMatchObject({
        domain: 'https://auth.internal',
        token: 'pat-from-file',
      })
    })
  })

  describe('createServerTransport', () => {
    it('configures authorization and header interceptors properly', async () => {
      process.env.ZITADEL_DOMAIN = 'https://zitadel.local'
      process.env.ZITADEL_EXTERNALDOMAIN = 'auth.example.com'
      process.env.CUSTOM_REQUEST_HEADERS = 'x-extra: one'

      const { createServerTransport } = await importClient()
      const event = createMockEvent({
        headers: {
          'user-agent': 'ButterTest/1.0',
          'x-forwarded-for': '203.0.113.5',
          'accept-language': 'en-US',
        },
      })

      createServerTransport('my-access-token', event)
      expect(createConnectTransportMock).toHaveBeenCalledTimes(1)

      const transportArgs = createConnectTransportMock.mock.calls[0][0] as any
      expect(transportArgs.baseUrl).toBe('https://zitadel.local')
      const [authInterceptor, headerInterceptor] = transportArgs.interceptors

      // Authorization interceptor sets Bearer token if missing
      const req1 = { header: new Headers() }
      const next1 = vi.fn((r) => r)
      authInterceptor(next1)(req1)
      expect(req1.header.get('Authorization')).toBe('Bearer my-access-token')

      // Authorization interceptor does not overwrite existing header
      const req2 = { header: new Headers({ Authorization: 'Bearer existing' }) }
      authInterceptor(next1)(req2)
      expect(req2.header.get('Authorization')).toBe('Bearer existing')

      // Header interceptor sets instance host, forwarded host, custom headers, and event headers
      const req3 = { header: new Headers() }
      headerInterceptor(next1)(req3)
      expect(req3.header.get('x-zitadel-instance-host')).toBe('auth.example.com')
      expect(req3.header.get('x-forwarded-host')).toBe('auth.example.com')
      expect(req3.header.get('x-extra')).toBe('one')
      expect(req3.header.get('user-agent')).toBe('ButterTest/1.0')
      expect(req3.header.get('x-forwarded-for')).toBe('203.0.113.5')
      expect(req3.header.get('accept-language')).toBe('en-US')
    })
  })

  describe('getZitadelClient & token handling', () => {
    it('uses PAT directly when token is set and keyFile is absent', async () => {
      process.env.ZITADEL_DOMAIN = 'https://zitadel.local'
      process.env.ZITADEL_SERVICE_USER_TOKEN = 'pat-secret'

      const { getZitadelClient } = await importClient()
      const client = await getZitadelClient({ name: 'MockService' })

      expect(client).toEqual({ mockClient: true })
      expect(newSystemTokenMock).not.toHaveBeenCalled()
      expect(createConnectTransportMock).toHaveBeenCalledTimes(1)
    })

    it('throws when neither token nor keyFile is configured', async () => {
      process.env.ZITADEL_DOMAIN = 'https://zitadel.local'
      const { getZitadelClient } = await importClient()

      await expect(getZitadelClient({ name: 'MockService' })).rejects.toThrow(
        'ZITADEL_SERVICE_USER_KEY_FILE or ZITADEL_SERVICE_USER_TOKEN is required'
      )
    })

    it('signs JWT from JSON keyFile, caches token, and refreshes near expiration', async () => {
      vi.useFakeTimers()
      vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))

      const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
      const pem = privateKey.export({ type: 'pkcs1', format: 'pem' }) as string

      process.env.ZITADEL_DOMAIN = 'https://zitadel.local'
      process.env.ZITADEL_EXTERNALDOMAIN = 'auth.example.com'
      process.env.ZITADEL_SERVICE_USER_KEY_FILE = '/keys/service.json'
      readFileSyncMock.mockReturnValue(JSON.stringify({ key: pem, clientId: 'svc-from-json' }))

      newSystemTokenMock
        .mockResolvedValueOnce('token-1')
        .mockResolvedValueOnce('token-2')

      const { getZitadelClient } = await importClient()
      await getZitadelClient({ name: 'Svc1' })
      expect(newSystemTokenMock).toHaveBeenCalledTimes(1)
      expect(newSystemTokenMock).toHaveBeenCalledWith(
        expect.objectContaining({
          audience: 'https://auth.example.com',
          subject: 'svc-from-json',
        })
      )

      // Within cache window -> reuses token-1
      vi.advanceTimersByTime(30 * 60 * 1000)
      await getZitadelClient({ name: 'Svc2' })
      expect(newSystemTokenMock).toHaveBeenCalledTimes(1)

      // Within 60s of 3500s expiration -> refreshes to token-2
      vi.advanceTimersByTime(30 * 60 * 1000)
      await getZitadelClient({ name: 'Svc3' })
      expect(newSystemTokenMock).toHaveBeenCalledTimes(2)
    })

    it('supports raw PEM keyFile, ZITADEL_CLIENT_ID override, and explicit AUDIENCE', async () => {
      const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
      const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }) as string

      process.env.ZITADEL_DOMAIN = 'https://zitadel.local'
      process.env.ZITADEL_SERVICE_USER_KEY_FILE = '/keys/raw.pem'
      process.env.ZITADEL_CLIENT_ID = 'custom-client-id'
      process.env.AUDIENCE = 'https://custom-aud.example'
      readFileSyncMock.mockReturnValue(pem)

      const { getZitadelClient } = await importClient()
      await getZitadelClient({ name: 'Svc' })

      expect(newSystemTokenMock).toHaveBeenCalledWith(
        expect.objectContaining({
          audience: 'https://custom-aud.example',
          subject: 'custom-client-id',
        })
      )
    })
  })
})
