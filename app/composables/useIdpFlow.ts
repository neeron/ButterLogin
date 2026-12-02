import { formatAuthError } from '~/utils/error'

export function useIdpFlow() {
  const activeIdps = useState<any[]>('active-idps', () => [])
  const loading = useState<boolean>('auth-loading', () => false)
  const error = useState<any>('auth-error', () => null)
  const authRequestId = useState<string | null>('auth-request-id', () => null)

  async function fetchActiveIdps() {
    try {
      const route = useRoute()
      const queryParams = new URLSearchParams()
      
      const reqId = route.query.authRequest || authRequestId.value
      if (reqId) {
        queryParams.set('authRequest', reqId as string)
      }
      if (route.query.organization) {
        queryParams.set('organization', route.query.organization as string)
      }
      
      const url = `/api/idp/active${queryParams.toString() ? '?' + queryParams.toString() : ''}`
      const res = await $fetch(url) as any
      activeIdps.value = res.identityProviders || []
    } catch (err) {
      console.error('Failed to fetch active IDPs', err)
    }
  }

  async function startIdpLogin(idpId: string, providerSlug: string = 'generic', linkToSessionId?: string) {
    loading.value = true
    error.value = null
    try {
      const route = useRoute()
      const queryParams = new URLSearchParams()
      const reqId = route.query.authRequest || authRequestId.value
      if (reqId) queryParams.set('authRequest', reqId as string)
      if (route.query.organization) queryParams.set('organization', route.query.organization as string)
      if (linkToSessionId) queryParams.set('linkToSessionId', linkToSessionId)
      
      const config = useRuntimeConfig()
      const base = config.app.baseURL.endsWith('/') ? config.app.baseURL.slice(0, -1) : config.app.baseURL
      
      const callbackUrl = window.location.origin + base + `/idp/${providerSlug}/process` + (queryParams.toString() ? '?' + queryParams.toString() : '')
      const failureUrl = window.location.origin + base + `/idp/${providerSlug}/failure` + (queryParams.toString() ? '?' + queryParams.toString() : '')
      
      const res = await $fetch('/api/idp/start', {
        method: 'POST',
        body: { idpId, successUrl: callbackUrl, failureUrl: failureUrl }
      }) as any

      if (res.nextStep?.case === 'authUrl' && res.nextStep?.value) {
        window.location.href = res.nextStep.value
      } else if (res.authUrl) { 
        window.location.href = res.authUrl
      } else {
        error.value = formatAuthError(null, 'Failed to start IDP login flow')
      }
    } catch (err: any) {
      error.value = formatAuthError(err, 'Failed to start IDP login.')
    } finally {
      loading.value = false
    }
  }

  return { activeIdps, fetchActiveIdps, startIdpLogin }
}
