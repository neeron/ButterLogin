import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setupNitroGlobals, createMockEvent } from '../../../helpers/nitro'
import {
  searchUsers,
  listAuthMethods,
  startIdentityProviderIntent,
  retrieveIdentityProviderIntent,
  addIDPLink,
  addHuman,
  updateHuman,
  listIDPLinks,
  removeIDPLink,
  getUserByID,
  listPasskeys,
  registerPasskey,
  verifyPasskeyRegistration,
  removePasskey,
  changePassword,
  requestPasswordReset,
  setUserPassword,
} from '../../../../server/utils/zitadel/user'

describe('server/utils/zitadel/user', () => {
  const mockClient = {
    listUsers: vi.fn(),
    listAuthenticationMethodTypes: vi.fn(),
    startIdentityProviderIntent: vi.fn(),
    retrieveIdentityProviderIntent: vi.fn(),
    addIDPLink: vi.fn(),
    addHumanUser: vi.fn(),
    updateHumanUser: vi.fn(),
    listIDPLinks: vi.fn(),
    removeIDPLink: vi.fn(),
    getUserByID: vi.fn(),
    listPasskeys: vi.fn(),
    registerPasskey: vi.fn(),
    verifyPasskeyRegistration: vi.fn(),
    removePasskey: vi.fn(),
    setPassword: vi.fn(),
    passwordReset: vi.fn(),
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

  it('searchUsers sends orQuery with loginNameQuery and emailQuery and limit 2', async () => {
    mockClient.listUsers.mockResolvedValue({ result: [{ id: 'u1' }] })
    const event = createMockEvent()

    const res = await searchUsers(event, 'alice@example.com')
    expect(res).toEqual({ result: [{ id: 'u1' }] })
    expect(mockClient.listUsers).toHaveBeenCalledWith({
      query: { limit: 2 },
      queries: [
        {
          query: {
            case: 'orQuery',
            value: {
              queries: [
                { query: { case: 'loginNameQuery', value: { loginName: 'alice@example.com', method: 1 } } },
                { query: { case: 'emailQuery', value: { emailAddress: 'alice@example.com', method: 1 } } },
              ],
            },
          },
        },
      ],
    })
  })

  it('listAuthMethods maps numeric enum values 0..8 and preserves unknown numbers', async () => {
    mockClient.listAuthenticationMethodTypes.mockResolvedValue({
      authMethodTypes: [0, 1, 2, 3, 4, 5, 6, 7, 8, 99],
    })
    const event = createMockEvent()

    const res = await listAuthMethods(event, 'u1')
    expect(res.authMethodTypes).toEqual([
      'AUTHENTICATION_METHOD_TYPE_UNSPECIFIED',
      'AUTHENTICATION_METHOD_TYPE_PASSWORD',
      'AUTHENTICATION_METHOD_TYPE_PASSKEY',
      'AUTHENTICATION_METHOD_TYPE_IDP',
      'AUTHENTICATION_METHOD_TYPE_TOTP',
      'AUTHENTICATION_METHOD_TYPE_U2F',
      'AUTHENTICATION_METHOD_TYPE_OTP_SMS',
      'AUTHENTICATION_METHOD_TYPE_OTP_EMAIL',
      'AUTHENTICATION_METHOD_TYPE_RECOVERY_CODE',
      99,
    ])
  })

  it('listAuthMethods handles absent authMethodTypes', async () => {
    mockClient.listAuthenticationMethodTypes.mockResolvedValue({})
    const event = createMockEvent()
    const res = await listAuthMethods(event, 'u1')
    expect(res).toEqual({})
  })

  it('startIdentityProviderIntent and retrieveIdentityProviderIntent forward expected payloads', async () => {
    mockClient.startIdentityProviderIntent.mockResolvedValue({ authUrl: 'https://idp' })
    mockClient.retrieveIdentityProviderIntent.mockResolvedValue({ userId: 'u1' })
    const event = createMockEvent()

    await startIdentityProviderIntent(event, 'idp-1', 'https://ok', 'https://fail')
    expect(mockClient.startIdentityProviderIntent).toHaveBeenCalledWith({
      idpId: 'idp-1',
      content: {
        case: 'urls',
        value: { successUrl: 'https://ok', failureUrl: 'https://fail' },
      },
    })

    await retrieveIdentityProviderIntent(event, 'intent-1', 'tok-1')
    expect(mockClient.retrieveIdentityProviderIntent).toHaveBeenCalledWith({
      idpIntentId: 'intent-1',
      idpIntentToken: 'tok-1',
    })
  })

  it('IDP link and human user helpers call corresponding client methods', async () => {
    const event = createMockEvent()
    mockClient.addIDPLink.mockResolvedValue({ details: {} })
    mockClient.addHumanUser.mockResolvedValue({ userId: 'u2' })
    mockClient.updateHumanUser.mockResolvedValue({ details: {} })
    mockClient.listIDPLinks.mockResolvedValue({ result: [] })
    mockClient.removeIDPLink.mockResolvedValue({ details: {} })
    mockClient.getUserByID.mockResolvedValue({ user: { userId: 'u2' } })

    await addIDPLink(event, 'u1', 'idp-1', 'ext-1', 'alice')
    expect(mockClient.addIDPLink).toHaveBeenCalledWith({
      userId: 'u1',
      idpLink: { idpId: 'idp-1', userId: 'ext-1', userName: 'alice' },
    })

    await addHuman(event, { username: 'alice' })
    expect(mockClient.addHumanUser).toHaveBeenCalledWith({ username: 'alice' })

    await updateHuman(event, { userId: 'u1' })
    expect(mockClient.updateHumanUser).toHaveBeenCalledWith({ userId: 'u1' })

    await listIDPLinks(event, 'u1')
    expect(mockClient.listIDPLinks).toHaveBeenCalledWith({ userId: 'u1' }, {})

    await removeIDPLink(event, 'u1', 'idp-1', 'ext-1')
    expect(mockClient.removeIDPLink).toHaveBeenCalledWith({ userId: 'u1', idpId: 'idp-1', linkedUserId: 'ext-1' }, {})

    await getUserByID(event, 'u1')
    expect(mockClient.getUserByID).toHaveBeenCalledWith({ userId: 'u1' })
  })

  it('passkey helpers call corresponding client methods', async () => {
    const event = createMockEvent()
    mockClient.listPasskeys.mockResolvedValue({ result: [] })
    mockClient.registerPasskey.mockResolvedValue({ passkeyId: 'pk-1' })
    mockClient.verifyPasskeyRegistration.mockResolvedValue({ details: {} })
    mockClient.removePasskey.mockResolvedValue({ details: {} })

    await listPasskeys(event, 'u1')
    expect(mockClient.listPasskeys).toHaveBeenCalledWith({ userId: 'u1' })

    await registerPasskey(event, 'u1', 'auth.example.com')
    expect(mockClient.registerPasskey).toHaveBeenCalledWith({
      userId: 'u1',
      domain: 'auth.example.com',
      authenticator: 0,
    })

    await verifyPasskeyRegistration(event, 'u1', 'pk-1', { id: 'cred' }, 'My Key')
    expect(mockClient.verifyPasskeyRegistration).toHaveBeenCalledWith({
      userId: 'u1',
      passkeyId: 'pk-1',
      publicKeyCredential: { id: 'cred' },
      passkeyName: 'My Key',
    })

    await removePasskey(event, 'u1', 'pk-1')
    expect(mockClient.removePasskey).toHaveBeenCalledWith({ userId: 'u1', passkeyId: 'pk-1' })
  })

  it('changePassword sends currentPassword verification', async () => {
    mockClient.setPassword.mockResolvedValue({ details: {} })
    const event = createMockEvent()

    await changePassword(event, 'u1', 'old-pw', 'new-pw')
    expect(mockClient.setPassword).toHaveBeenCalledWith({
      userId: 'u1',
      newPassword: { password: 'new-pw', changeRequired: false },
      verification: { case: 'currentPassword', value: 'old-pw' },
    })
  })

  it('requestPasswordReset includes urlTemplate only when provided', async () => {
    mockClient.passwordReset.mockResolvedValue({ details: {} })
    const event = createMockEvent()

    await requestPasswordReset(event, 'u1')
    expect(mockClient.passwordReset).toHaveBeenLastCalledWith({
      userId: 'u1',
      medium: {
        case: 'sendLink',
        value: { notificationType: 1 },
      },
    })

    await requestPasswordReset(event, 'u1', 'https://auth.example/set?code={{.Code}}')
    expect(mockClient.passwordReset).toHaveBeenLastCalledWith({
      userId: 'u1',
      medium: {
        case: 'sendLink',
        value: {
          notificationType: 1,
          urlTemplate: 'https://auth.example/set?code={{.Code}}',
        },
      },
    })
  })

  it('setUserPassword includes verificationCode only when provided', async () => {
    mockClient.setPassword.mockResolvedValue({ details: {} })
    const event = createMockEvent()

    await setUserPassword(event, 'u1', 'new-pw')
    expect(mockClient.setPassword).toHaveBeenLastCalledWith({
      userId: 'u1',
      newPassword: { password: 'new-pw', changeRequired: false },
    })

    await setUserPassword(event, 'u1', 'new-pw', 'code-123')
    expect(mockClient.setPassword).toHaveBeenLastCalledWith({
      userId: 'u1',
      newPassword: { password: 'new-pw', changeRequired: false },
      verification: { case: 'verificationCode', value: 'code-123' },
    })
  })
})
