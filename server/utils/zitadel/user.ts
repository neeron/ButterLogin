import { UserService } from '@zitadel/proto/zitadel/user/v2/user_service_pb'
import type { H3Event } from 'h3'

const AuthMethodTypeMap: Record<number, string> = {
  0: 'AUTHENTICATION_METHOD_TYPE_UNSPECIFIED',
  1: 'AUTHENTICATION_METHOD_TYPE_PASSWORD',
  2: 'AUTHENTICATION_METHOD_TYPE_PASSKEY',
  3: 'AUTHENTICATION_METHOD_TYPE_IDP',
  4: 'AUTHENTICATION_METHOD_TYPE_TOTP',
  5: 'AUTHENTICATION_METHOD_TYPE_U2F',
  6: 'AUTHENTICATION_METHOD_TYPE_OTP_SMS',
  7: 'AUTHENTICATION_METHOD_TYPE_OTP_EMAIL',
  8: 'AUTHENTICATION_METHOD_TYPE_RECOVERY_CODE',
}

export async function searchUsers(event: H3Event, searchValue: string) {
  const client = await getZitadelClient(UserService, event) as any
  
  const res = await client.listUsers({
    query: { limit: 2 },
    queries: [
      {
        query: {
          case: 'orQuery',
          value: {
            queries: [
              { query: { case: 'loginNameQuery', value: { loginName: searchValue, method: 1 } } },
              { query: { case: 'emailQuery', value: { emailAddress: searchValue, method: 1 } } }
            ]
          }
        }
      }
    ]
  })
  return sanitizeResponse(res)
}

export async function listAuthMethods(event: H3Event, userId: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.listAuthenticationMethodTypes({ userId })
  
  if (res.authMethodTypes) {
    res.authMethodTypes = res.authMethodTypes.map((type: number) => AuthMethodTypeMap[type] || type)
  }
  
  return sanitizeResponse(res)
}

export async function startIdentityProviderIntent(event: H3Event, idpId: string, successUrl: string, failureUrl: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.startIdentityProviderIntent({
    idpId,
    content: {
      case: 'urls',
      value: { successUrl, failureUrl }
    }
  })
  return sanitizeResponse(res)
}

export async function retrieveIdentityProviderIntent(event: H3Event, idpIntentId: string, idpIntentToken: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.retrieveIdentityProviderIntent({ idpIntentId, idpIntentToken })
  return sanitizeResponse(res)
}

export async function addIDPLink(event: H3Event, userId: string, idpId: string, idpUserId: string, idpUserName: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.addIDPLink({
    userId,
    idpLink: { idpId, userId: idpUserId, userName: idpUserName }
  })
  return sanitizeResponse(res)
}

export async function addHuman(event: H3Event, payload: any) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.addHumanUser(payload)
  return sanitizeResponse(res)
}

export async function updateHuman(event: H3Event, payload: any) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.updateHumanUser(payload)
  return sanitizeResponse(res)
}

export async function listIDPLinks(event: H3Event, userId: string) {
  const client = await getZitadelClient(UserService, event) as any
  return client.listIDPLinks({ userId }, {})
}

export async function removeIDPLink(event: H3Event, userId: string, idpId: string, linkedUserId: string) {
  const client = await getZitadelClient(UserService, event) as any
  return client.removeIDPLink({ userId, idpId, linkedUserId }, {})
}

export async function getUserByID(event: H3Event, userId: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.getUserByID({ userId })
  return sanitizeResponse(res)
}

export async function listPasskeys(event: H3Event, userId: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.listPasskeys({ userId })
  return sanitizeResponse(res)
}

export async function registerPasskey(event: H3Event, userId: string, domain: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.registerPasskey({ 
    userId, 
    domain,
    authenticator: 0,
  })
  return sanitizeResponse(res)
}

export async function verifyPasskeyRegistration(event: H3Event, userId: string, passkeyId: string, publicKeyCredential: any, passkeyName: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.verifyPasskeyRegistration({
    userId,
    passkeyId,
    publicKeyCredential,
    passkeyName,
  })
  return sanitizeResponse(res)
}

export async function removePasskey(event: H3Event, userId: string, passkeyId: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.removePasskey({ userId, passkeyId })
  return sanitizeResponse(res)
}

export async function changePassword(event: H3Event, userId: string, currentPassword: string, newPassword: string) {
  const client = await getZitadelClient(UserService, event) as any
  const res = await client.setPassword({ 
    userId, 
    newPassword: { password: newPassword, changeRequired: false },
    verification: { case: 'currentPassword', value: currentPassword }
  })
  return sanitizeResponse(res)
}

export async function requestPasswordReset(event: H3Event, userId: string, urlTemplate?: string) {
  const client = await getZitadelClient(UserService, event) as any
  const sendLink: Record<string, any> = {
    notificationType: 1, // NotificationType.Email
  }
  if (urlTemplate) {
    sendLink.urlTemplate = urlTemplate
  }

  const res = await client.passwordReset({
    userId,
    medium: {
      case: 'sendLink',
      value: sendLink,
    },
  })
  return sanitizeResponse(res)
}

export async function setUserPassword(event: H3Event, userId: string, newPassword: string, verificationCode?: string) {
  const client = await getZitadelClient(UserService, event) as any
  const payload: Record<string, any> = {
    userId,
    newPassword: { password: newPassword, changeRequired: false },
  }
  if (verificationCode) {
    payload.verification = { case: 'verificationCode', value: verificationCode }
  }

  const res = await client.setPassword(payload)
  return sanitizeResponse(res)
}
