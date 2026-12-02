import { SettingsService } from '@zitadel/proto/zitadel/settings/v2/settings_service_pb'
import type { H3Event } from 'h3'

export async function resolveOrgId(
  event: H3Event,
  authRequestId?: string,
  explicitOrgId?: string
): Promise<string | undefined> {
  if (explicitOrgId) {
    return explicitOrgId
  }

  if (authRequestId) {
    try {
      const authReq = await getAuthRequest(event, authRequestId)
      const resourceOwner = authReq?.authRequest?.creationDetails?.resourceOwner
      if (resourceOwner) return resourceOwner
    } catch (e) {
      console.warn('Failed fetching auth request for org resolution:', e)
    }
  }

  return getDefaultOrg(event)
}

export async function getLoginSettings(
  event: H3Event,
  authRequestId?: string,
  explicitOrgId?: string
) {
  const client = await getZitadelClient(SettingsService, event) as any
  const orgId = await resolveOrgId(event, authRequestId, explicitOrgId)

  if (orgId) {
    try {
      const orgRes = await client.getLoginSettings({ ctx: makeReqCtx(orgId) })
      if (orgRes?.settings) {
        return sanitizeResponse(orgRes.settings)
      }
    } catch (e) {
      console.warn('Failed fetching org login settings, falling back to instance:', e)
    }
  }

  const instanceRes = await client.getLoginSettings({ ctx: makeReqCtx() })
  return sanitizeResponse(instanceRes?.settings ?? null)
}

export async function getPasswordComplexitySettings(
  event: H3Event,
  authRequestId?: string,
  explicitOrgId?: string
) {
  const client = await getZitadelClient(SettingsService, event) as any
  const orgId = await resolveOrgId(event, authRequestId, explicitOrgId)

  let rawSettings: any = null

  if (orgId) {
    try {
      const orgRes = await client.getPasswordComplexitySettings({ ctx: makeReqCtx(orgId) })
      rawSettings = orgRes?.settings ?? null
    } catch (e) {
      console.warn('Failed fetching org password complexity settings, falling back to instance:', e)
    }
  }

  if (!rawSettings) {
    const instanceRes = await client.getPasswordComplexitySettings({ ctx: makeReqCtx() })
    rawSettings = instanceRes?.settings ?? null
  }

  const settings = sanitizeResponse(rawSettings)
  if (!settings) return null

  return {
    minLength: Number(settings.minLength ?? 0),
    requiresUppercase: Boolean(settings.requiresUppercase),
    requiresLowercase: Boolean(settings.requiresLowercase),
    requiresNumber: Boolean(settings.requiresNumber),
    requiresSymbol: Boolean(settings.requiresSymbol),
  }
}
