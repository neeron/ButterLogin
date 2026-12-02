import { createPublicKey, verify, type JsonWebKey } from 'node:crypto'
import { getHeader } from 'h3'
import { getZitadelConfig } from '../../utils/zitadel/client'

interface JwkWithKid extends JsonWebKey {
  kid?: string
  alg?: string
  use?: string
}

interface JwksCache {
  keys: JwkWithKid[]
  fetchedAt: number
}

const JWKS_TTL_MS = 5 * 60 * 1000
let jwksCache: JwksCache | null = null

const ALG_MAP: Record<string, { hash: string; isEc?: boolean }> = {
  RS256: { hash: 'RSA-SHA256' },
  RS384: { hash: 'RSA-SHA384' },
  RS512: { hash: 'RSA-SHA512' },
  ES256: { hash: 'sha256', isEc: true },
  ES384: { hash: 'sha384', isEc: true },
  ES512: { hash: 'sha512', isEc: true },
}

async function fetchZitadelJwks(forceRefresh = false): Promise<JwkWithKid[]> {
  if (!forceRefresh && jwksCache && Date.now() - jwksCache.fetchedAt < JWKS_TTL_MS) {
    return jwksCache.keys
  }

  const config = getZitadelConfig()
  if (!config.domain) {
    throw new Error('Zitadel domain is not configured')
  }

  const headers: Record<string, string> = {}
  if (config.externalDomain) {
    headers['x-zitadel-instance-host'] = config.externalDomain
    headers['x-forwarded-host'] = config.externalDomain
  }
  if (config.customHeaders) {
    Object.assign(headers, config.customHeaders)
  }

  const jwksUrl = new URL('/oauth/v2/keys', config.domain).toString()
  const res = await fetch(jwksUrl, { headers })
  if (!res.ok) {
    throw new Error(`Failed to fetch JWKS (${res.status})`)
  }

  const data = (await res.json()) as { keys?: JwkWithKid[] }
  const keys = Array.isArray(data.keys) ? data.keys : []
  jwksCache = { keys, fetchedAt: Date.now() }
  return keys
}

async function verifyLogoutToken(token: string): Promise<Record<string, unknown> | null> {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [headerB64, payloadB64, signatureB64] = parts
  if (!headerB64 || !payloadB64 || !signatureB64) return null

  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8')) as {
    alg?: string
    kid?: string
  }

  const algSpec = header.alg ? ALG_MAP[header.alg] : undefined
  if (!algSpec) return null

  let keys = await fetchZitadelJwks()
  let jwk = header.kid ? keys.find((k) => k.kid === header.kid) : keys[0]

  // Refresh once if the signing key rotated
  if (!jwk && header.kid) {
    keys = await fetchZitadelJwks(true)
    jwk = keys.find((k) => k.kid === header.kid)
  }
  if (!jwk) return null

  const publicKey = createPublicKey({ key: jwk, format: 'jwk' })
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf-8')
  const signature = Buffer.from(signatureB64, 'base64url')

  const isValid = algSpec.isEc
    ? verify(algSpec.hash, signingInput, { key: publicKey, dsaEncoding: 'ieee-p1363' }, signature)
    : verify(algSpec.hash, signingInput, publicKey, signature)

  if (!isValid) return null

  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as Record<string, unknown>

  if (typeof payload.exp === 'number' && Date.now() >= payload.exp * 1000) {
    return null
  }

  return payload
}

function isSafeRelativePath(uri: string): boolean {
  return uri.startsWith('/') && !uri.startsWith('//') && !uri.startsWith('/\\')
}

function isSafeRedirectUri(uri: string): boolean {
  if (isSafeRelativePath(uri)) return true
  try {
    const parsed = new URL(uri)
    if (parsed.protocol === 'https:') return true
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true
    }
    return false
  } catch {
    return false
  }
}

function isAllowedFallbackRedirect(uri: string, allowedHosts: Set<string>): boolean {
  if (isSafeRelativePath(uri)) return true
  if (!isSafeRedirectUri(uri)) return false
  try {
    const parsed = new URL(uri)
    return allowedHosts.has(parsed.host.toLowerCase()) || allowedHosts.has(parsed.hostname.toLowerCase())
  } catch {
    return false
  }
}

/**
 * POST /api/logout/process
 *
 * Handles the OIDC Back-Channel / Front-Channel logout flow.
 * Zitadel redirects to /logout?logout_token=<JWT>&post_logout_redirect=<uri>
 *
 * Verifies the signed logout_token against Zitadel's JWKS before trusting
 * post_logout_redirect_uri. Unverified fallback query parameters are restricted
 * to relative or same-origin URLs to prevent open redirects.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { logoutToken, postLogoutRedirectFallback } = body

  let postLogoutRedirectUri: string | null = null

  if (typeof logoutToken === 'string' && logoutToken.length > 0) {
    try {
      const payload = await verifyLogoutToken(logoutToken)
      if (
        payload &&
        typeof payload.post_logout_redirect_uri === 'string' &&
        isSafeRedirectUri(payload.post_logout_redirect_uri)
      ) {
        postLogoutRedirectUri = payload.post_logout_redirect_uri
      }
    } catch (err) {
      console.error('[logout] Failed to verify logout_token:', err)
    }
  }

  // Only allow the unverified fallback query param if it stays on a relative or trusted origin
  if (!postLogoutRedirectUri && typeof postLogoutRedirectFallback === 'string' && postLogoutRedirectFallback.length > 0) {
    const config = getZitadelConfig()
    const allowedHosts = new Set<string>()
    const requestHost = getHeader(event, 'host')
    if (requestHost) allowedHosts.add(requestHost.toLowerCase())
    if (config.externalDomain) allowedHosts.add(config.externalDomain.toLowerCase())
    if (config.domain) {
      try {
        allowedHosts.add(new URL(config.domain).host.toLowerCase())
      } catch {
        // ignore invalid URL
      }
    }

    if (isAllowedFallbackRedirect(postLogoutRedirectFallback, allowedHosts)) {
      postLogoutRedirectUri = postLogoutRedirectFallback
    }
  }

  return { postLogoutRedirectUri }
})
