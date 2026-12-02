import { SettingsService } from '@zitadel/proto/zitadel/settings/v2/settings_service_pb'
import { OrganizationService } from '@zitadel/proto/zitadel/org/v2/org_service_pb'
import { IdentityProviderService } from '@zitadel/proto/zitadel/idp/v2/idp_service_pb'
import type { H3Event } from 'h3'

export async function getActiveIdentityProviders(event: H3Event, authRequestId?: string, explicitOrgId?: string) {
  const client = await getZitadelClient(SettingsService, event) as any
  
  let orgId: string | undefined = explicitOrgId

  if (!orgId && authRequestId) {
    try {
      const authReq = await getAuthRequest(event, authRequestId)
      orgId = authReq?.authRequest?.creationDetails?.resourceOwner
    } catch (e) {
      console.warn("Failed fetching auth request:", e)
    }
  }

  if (!orgId) {
    orgId = await getDefaultOrg(event)
  }

  let orgIdps: any[] = []
  if (orgId) {
    try {
      const orgRes = await client.getActiveIdentityProviders({ ctx: makeReqCtx(orgId) })
      orgIdps = orgRes.identityProviders || []
    } catch (e) {
      console.warn("Failed fetching org IDPs:", e)
    }
  }

  let instanceIdps: any[] = []
  try {
    const instanceRes = await client.getActiveIdentityProviders({ ctx: makeReqCtx() })
    instanceIdps = instanceRes.identityProviders || []
  } catch (e) {
    console.warn("Failed fetching instance IDPs:", e)
  }

  const mergedMap = new Map()
  for (const idp of instanceIdps) {
    mergedMap.set(idp.id, idp)
  }
  for (const idp of orgIdps) {
    mergedMap.set(idp.id, idp)
  }

  return sanitizeResponse({
    identityProviders: Array.from(mergedMap.values()),
    details: {}
  })
}

export async function getIDPByID(event: H3Event, id: string) {
  const client = await getZitadelClient(IdentityProviderService, event) as any
  const res = await client.getIDPByID({ id })
  return sanitizeResponse(res.idp)
}

export async function getDefaultOrg(event: H3Event): Promise<string | undefined> {
  const client = await getZitadelClient(OrganizationService, event) as any
  try {
    const res = await client.listOrganizations({
      queries: [{ query: { case: 'defaultQuery', value: {} } }]
    }, {})
    
    if (res?.result && res.result.length > 0) {
      return res.result[0].id
    }
    return undefined
  } catch (e) {
    console.warn("Failed fetching default org:", e)
    return undefined
  }
}
