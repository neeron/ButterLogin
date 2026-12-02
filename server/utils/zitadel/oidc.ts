import { OIDCService } from '@zitadel/proto/zitadel/oidc/v2/oidc_service_pb'
import { SAMLService } from '@zitadel/proto/zitadel/saml/v2/saml_service_pb'
import type { H3Event } from 'h3'

export async function finalizeAuth(event: H3Event, authRequestId: string, sessionId: string, sessionToken: string) {
  const client = await getZitadelClient(OIDCService, event) as any
  const res = await client.createCallback({
    authRequestId,
    callbackKind: {
      case: 'session',
      value: { sessionId, sessionToken }
    }
  })
  return sanitizeResponse(res)
}

export async function getAuthRequest(event: H3Event, authRequestId: string) {
  const client = await getZitadelClient(OIDCService, event) as any
  const res = await client.getAuthRequest({ authRequestId })
  return sanitizeResponse(res)
}

export async function finalizeSamlAuth(event: H3Event, samlRequestId: string, sessionId: string, sessionToken: string) {
  const client = await getZitadelClient(SAMLService, event) as any
  const res = await client.createResponse({
    samlRequestId,
    session: { sessionId, sessionToken }
  })
  return sanitizeResponse(res)
}

export async function getSamlRequest(event: H3Event, samlRequestId: string) {
  const client = await getZitadelClient(SAMLService, event) as any
  const res = await client.getSAMLRequest({ samlRequestId })
  return sanitizeResponse(res)
}
