import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { generateKeyPairSync, sign } from 'node:crypto'
import { setupNitroGlobals, createMockEvent } from '../../../helpers/nitro'

const getZitadelConfigMock = vi.fn()

vi.mock('../../../../server/utils/zitadel/client', () => ({
  getZitadelConfig: getZitadelConfigMock,
}))

function createSignedJwt(
  header: Record<string, any>,
  payload: Record<string, any>,
  privateKey: any,
  alg: 'RS256' | 'ES256'
): string {
  const headerB64 = Buffer.from(JSON.stringify(header)).toString('base64url')
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf-8')

  const signature =
    alg === 'ES256'
      ? sign('sha256', signingInput, { key: privateKey, dsaEncoding: 'ieee-p1363' })
      : sign('RSA-SHA256', signingInput, privateKey)

  return `${headerB64}.${payloadB64}.${signature.toString('base64url')}`
}

describe('server/api/logout/process.post.ts', () => {
  let globals: Record<string, any>
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    globals = setupNitroGlobals()
    getZitadelConfigMock.mockReturnValue({
      domain: 'https://zitadel.example.com',
      externalDomain: 'auth.example.com',
      customHeaders: { 'x-test': '1' },
    })
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('verifies a valid RS256 logout_token and returns safe post_logout_redirect_uri', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const jwk = { ...(publicKey.export({ format: 'jwk' }) as any), kid: 'rsa-1', alg: 'RS256' }

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ keys: [jwk] }),
    })

    const token = createSignedJwt(
      { alg: 'RS256', kid: 'rsa-1' },
      {
        post_logout_redirect_uri: 'https://app.example.com/logged-out',
        exp: Math.floor(Date.now() / 1000) + 300,
      },
      privateKey,
      'RS256'
    )

    const handler = (await import('../../../../server/api/logout/process.post')).default
    globals.readBody.mockResolvedValue({ logoutToken: token })

    const res = await handler(createMockEvent())
    expect(res).toEqual({ postLogoutRedirectUri: 'https://app.example.com/logged-out' })
    expect(fetchMock).toHaveBeenCalledWith('https://zitadel.example.com/oauth/v2/keys', {
      headers: {
        'x-zitadel-instance-host': 'auth.example.com',
        'x-forwarded-host': 'auth.example.com',
        'x-test': '1',
      },
    })
  })

  it('verifies a valid ES256 logout_token using IEEE P1363 encoding', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' })
    const jwk = { ...(publicKey.export({ format: 'jwk' }) as any), kid: 'ec-1', alg: 'ES256' }

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ keys: [jwk] }),
    })

    const token = createSignedJwt(
      { alg: 'ES256', kid: 'ec-1' },
      {
        post_logout_redirect_uri: 'http://localhost:3000/after-logout',
        exp: Math.floor(Date.now() / 1000) + 300,
      },
      privateKey,
      'ES256'
    )

    const handler = (await import('../../../../server/api/logout/process.post')).default
    globals.readBody.mockResolvedValue({ logoutToken: token })

    const res = await handler(createMockEvent())
    expect(res).toEqual({ postLogoutRedirectUri: 'http://localhost:3000/after-logout' })
  })

  it('refreshes JWKS once when kid is not found in cached keys (key rotation)', async () => {
    const key1 = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const key2 = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const jwk1 = { ...(key1.publicKey.export({ format: 'jwk' }) as any), kid: 'old-key' }
    const jwk2 = { ...(key2.publicKey.export({ format: 'jwk' }) as any), kid: 'new-key' }

    fetchMock
      .mockResolvedValueOnce({ ok: true, json: async () => ({ keys: [jwk1] }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ keys: [jwk2] }) })

    const token = createSignedJwt(
      { alg: 'RS256', kid: 'new-key' },
      { post_logout_redirect_uri: '/logout/done' },
      key2.privateKey,
      'RS256'
    )

    const handler = (await import('../../../../server/api/logout/process.post')).default
    globals.readBody.mockResolvedValue({ logoutToken: token })

    const res = await handler(createMockEvent())
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(res).toEqual({ postLogoutRedirectUri: '/logout/done' })
  })

  it('rejects expired, tampered, malformed, unsupported alg, and unsafe redirect URIs', async () => {
    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const otherKey = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const jwk = { ...(publicKey.export({ format: 'jwk' }) as any), kid: 'rsa-1' }

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ keys: [jwk] }),
    })

    const handler = (await import('../../../../server/api/logout/process.post')).default

    // Expired
    const expired = createSignedJwt(
      { alg: 'RS256', kid: 'rsa-1' },
      { post_logout_redirect_uri: 'https://app.example.com', exp: Math.floor(Date.now() / 1000) - 10 },
      privateKey,
      'RS256'
    )
    globals.readBody.mockResolvedValue({ logoutToken: expired })
    expect(await handler(createMockEvent())).toEqual({ postLogoutRedirectUri: null })

    // Tampered / wrong signing key
    const wrongSig = createSignedJwt(
      { alg: 'RS256', kid: 'rsa-1' },
      { post_logout_redirect_uri: 'https://app.example.com' },
      otherKey.privateKey,
      'RS256'
    )
    globals.readBody.mockResolvedValue({ logoutToken: wrongSig })
    expect(await handler(createMockEvent())).toEqual({ postLogoutRedirectUri: null })

    // Unsafe redirect URI in valid token
    const unsafeUri = createSignedJwt(
      { alg: 'RS256', kid: 'rsa-1' },
      { post_logout_redirect_uri: 'javascript:alert(1)' },
      privateKey,
      'RS256'
    )
    globals.readBody.mockResolvedValue({ logoutToken: unsafeUri })
    expect(await handler(createMockEvent())).toEqual({ postLogoutRedirectUri: null })

    // Malformed & unsupported alg
    globals.readBody.mockResolvedValue({ logoutToken: 'not.a.jwt.here' })
    expect(await handler(createMockEvent())).toEqual({ postLogoutRedirectUri: null })

    const hsHeader = Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url')
    const hsPayload = Buffer.from(JSON.stringify({ post_logout_redirect_uri: '/ok' })).toString('base64url')
    globals.readBody.mockResolvedValue({ logoutToken: `${hsHeader}.${hsPayload}.sig` })
    expect(await handler(createMockEvent())).toEqual({ postLogoutRedirectUri: null })
  })

  it('enforces open-redirect protection on postLogoutRedirectFallback', async () => {
    const handler = (await import('../../../../server/api/logout/process.post')).default

    // Safe relative path -> allowed
    globals.readBody.mockResolvedValue({ postLogoutRedirectFallback: '/logout/done' })
    expect(await handler(createMockEvent())).toEqual({ postLogoutRedirectUri: '/logout/done' })

    // Protocol-relative or backslash bypass -> rejected
    globals.readBody.mockResolvedValue({ postLogoutRedirectFallback: '//evil.com' })
    expect(await handler(createMockEvent())).toEqual({ postLogoutRedirectUri: null })

    globals.readBody.mockResolvedValue({ postLogoutRedirectFallback: '/\\evil.com' })
    expect(await handler(createMockEvent())).toEqual({ postLogoutRedirectUri: null })

    // Same-origin via host header -> allowed
    globals.readBody.mockResolvedValue({ postLogoutRedirectFallback: 'https://login.myapp.com/done' })
    expect(await handler(createMockEvent({ headers: { host: 'login.myapp.com' } }))).toEqual({
      postLogoutRedirectUri: 'https://login.myapp.com/done',
    })

    // Trusted config.externalDomain -> allowed
    globals.readBody.mockResolvedValue({ postLogoutRedirectFallback: 'https://auth.example.com/done' })
    expect(await handler(createMockEvent())).toEqual({
      postLogoutRedirectUri: 'https://auth.example.com/done',
    })

    // Untrusted external origin -> rejected
    globals.readBody.mockResolvedValue({ postLogoutRedirectFallback: 'https://evil.com/phish' })
    expect(await handler(createMockEvent({ headers: { host: 'login.myapp.com' } }))).toEqual({
      postLogoutRedirectUri: null,
    })
  })
})
