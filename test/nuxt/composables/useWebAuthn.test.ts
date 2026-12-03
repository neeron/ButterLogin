import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { defineComponent } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { useWebAuthn } from '~/composables/useWebAuthn'

function toArrayBuffer(str: string): ArrayBuffer {
  const bytes = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i)
  return bytes.buffer
}

function fromArrayBuffer(buf: ArrayBuffer): string {
  return String.fromCharCode(...new Uint8Array(buf))
}

async function mountWebAuthn() {
  let api!: ReturnType<typeof useWebAuthn>
  const Wrapper = defineComponent({
    setup() {
      api = useWebAuthn()
      return () => null
    },
  })
  await mountSuspended(Wrapper)
  return api
}

describe('useWebAuthn', () => {
  const originalPublicKeyCredential = (window as any).PublicKeyCredential
  const originalCredentials = navigator.credentials

  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    Object.defineProperty(window, 'PublicKeyCredential', {
      value: originalPublicKeyCredential,
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'credentials', {
      value: originalCredentials,
      configurable: true,
      writable: true,
    })
  })

  it('throws when WebAuthn is not supported in the browser', async () => {
    Object.defineProperty(window, 'PublicKeyCredential', {
      value: undefined,
      configurable: true,
      writable: true,
    })
    const { isSupported, authenticate, register } = await mountWebAuthn()
    expect(isSupported.value).toBe(false)

    await expect(authenticate({ challenge: 'AQID' })).rejects.toThrow(
      'WebAuthn is not supported in this browser'
    )
    await expect(register({ challenge: 'AQID', user: { id: 'AQID' } })).rejects.toThrow(
      'WebAuthn is not supported in this browser'
    )
  })

  it('authenticate unwraps publicKey envelope, converts base64url buffers, and formats assertion', async () => {
    const getMock = vi.fn().mockResolvedValue({
      type: 'public-key',
      id: 'cred-id',
      rawId: toArrayBuffer('raw-id-bytes'),
      response: {
        clientDataJSON: toArrayBuffer('client-data'),
        authenticatorData: toArrayBuffer('auth-data'),
        signature: toArrayBuffer('sig-bytes'),
        userHandle: toArrayBuffer('user-1'),
      },
    })

    Object.defineProperty(window, 'PublicKeyCredential', {
      value: function PublicKeyCredential() {},
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'credentials', {
      value: { get: getMock, create: vi.fn() },
      configurable: true,
      writable: true,
    })

    const { isSupported, authenticate } = await mountWebAuthn()
    expect(isSupported.value).toBe(true)

    // Challenge with '-' and '_' and unpadded length (base64url of 'hello?>?')
    const challengeB64Url = Buffer.from('hello?>?').toString('base64url')
    const credIdB64Url = Buffer.from('allow-1').toString('base64url')

    const result = await authenticate({
      publicKey: {
        challenge: challengeB64Url,
        allowCredentials: [{ type: 'public-key', id: credIdB64Url }],
      },
    })

    const passedOpts = getMock.mock.calls[0]![0].publicKey
    expect(fromArrayBuffer(passedOpts.challenge)).toBe('hello?>?')
    expect(fromArrayBuffer(passedOpts.allowCredentials[0].id)).toBe('allow-1')

    expect(result).toEqual({
      type: 'public-key',
      id: 'cred-id',
      rawId: Buffer.from('raw-id-bytes').toString('base64url'),
      response: {
        clientDataJSON: Buffer.from('client-data').toString('base64url'),
        authenticatorData: Buffer.from('auth-data').toString('base64url'),
        signature: Buffer.from('sig-bytes').toString('base64url'),
        userHandle: Buffer.from('user-1').toString('base64url'),
      },
    })
  })

  it('authenticate also supports unwrapped options and throws if no credential is returned', async () => {
    const getMock = vi.fn().mockResolvedValue(null)
    Object.defineProperty(window, 'PublicKeyCredential', {
      value: function PublicKeyCredential() {},
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'credentials', {
      value: { get: getMock },
      configurable: true,
      writable: true,
    })

    const { authenticate } = await mountWebAuthn()
    await expect(authenticate({ challenge: Buffer.from('abc').toString('base64url') })).rejects.toThrow(
      'No credential returned'
    )
  })

  it('register unwraps publicKey envelope, converts buffers, and formats attestation', async () => {
    const createMock = vi.fn().mockResolvedValue({
      type: 'public-key',
      id: 'new-cred',
      rawId: toArrayBuffer('new-raw-id'),
      response: {
        clientDataJSON: toArrayBuffer('reg-client'),
        attestationObject: toArrayBuffer('reg-attest'),
      },
    })

    Object.defineProperty(window, 'PublicKeyCredential', {
      value: function PublicKeyCredential() {},
      configurable: true,
      writable: true,
    })
    Object.defineProperty(navigator, 'credentials', {
      value: { create: createMock },
      configurable: true,
      writable: true,
    })

    const { register } = await mountWebAuthn()
    const res = await register({
      publicKey: {
        challenge: Buffer.from('reg-chal').toString('base64url'),
        user: { id: Buffer.from('usr-1').toString('base64url'), name: 'alice' },
        excludeCredentials: [{ type: 'public-key', id: Buffer.from('excl-1').toString('base64url') }],
      },
    })

    const passedOpts = createMock.mock.calls[0]![0].publicKey
    expect(fromArrayBuffer(passedOpts.challenge)).toBe('reg-chal')
    expect(fromArrayBuffer(passedOpts.user.id)).toBe('usr-1')
    expect(fromArrayBuffer(passedOpts.excludeCredentials[0].id)).toBe('excl-1')

    expect(res).toEqual({
      type: 'public-key',
      id: 'new-cred',
      rawId: Buffer.from('new-raw-id').toString('base64url'),
      response: {
        clientDataJSON: Buffer.from('reg-client').toString('base64url'),
        attestationObject: Buffer.from('reg-attest').toString('base64url'),
      },
    })

    createMock.mockResolvedValueOnce(null)
    await expect(
      register({ challenge: Buffer.from('x').toString('base64url'), user: { id: Buffer.from('u').toString('base64url') } })
    ).rejects.toThrow('No credential created')
  })
})
