import { SessionService } from '@zitadel/proto/zitadel/session/v2/session_service_pb'
import type { H3Event } from 'h3'
import { randomUUID } from 'node:crypto'
import { getCookie, setCookie, getHeader } from 'h3'

export async function createSession(event: H3Event, loginName?: string | null, userId?: string | null, idpIntentId?: string | null, idpIntentToken?: string | null) {
  const client = await getZitadelClient(SessionService, event) as any
  
  const checks: any = {}
  if (userId) {
    checks.user = { search: { case: 'userId', value: userId } }
  } else if (loginName) {
    checks.user = { search: { case: 'loginName', value: loginName } }
  }
  
  if (idpIntentId && idpIntentToken) {
    checks.idpIntent = { idpIntentId, idpIntentToken }
  }

  let fingerprintId = getCookie(event, 'fingerprintId')
  if (!fingerprintId) {
    fingerprintId = randomUUID()
    setCookie(event, 'fingerprintId', fingerprintId, { httpOnly: true, path: '/', maxAge: 31536000 })
  }

  const userAgentHeader = getHeader(event, 'user-agent')
  const ip = getHeader(event, 'x-forwarded-for') || ''
  
  const userAgent = {
    fingerprintId,
    ip,
    header: userAgentHeader ? {
      'user-agent': { values: [userAgentHeader] }
    } : {}
  }

  const res = await client.createSession({ checks, userAgent })
  return sanitizeResponse(res)
}

export async function updateZitadelSession(event: H3Event, sessionId: string, sessionToken: string, checks: any, challenges?: any) {
  const client = await getZitadelClient(SessionService, event) as any
  const req: any = { sessionId, sessionToken }
  if (checks) req.checks = checks
  if (challenges) req.challenges = challenges
  
  const res = await client.setSession(req)
  return sanitizeResponse(res)
}

export async function getZitadelSession(event: H3Event, sessionId: string, sessionToken: string) {
  const client = await getZitadelClient(SessionService, event) as any
  const res = await client.getSession({ sessionId }, { headers: { 'x-zitadel-session-token': sessionToken } })
  return sanitizeResponse(res)
}

export async function deleteSession(event: H3Event, sessionId: string, sessionToken: string) {
  const client = await getZitadelClient(SessionService, event) as any
  const res = await client.deleteSession({ sessionId, sessionToken })
  return sanitizeResponse(res)
}
