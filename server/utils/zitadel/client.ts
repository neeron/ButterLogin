import { createConnectTransport } from '@connectrpc/connect-node'
import { createClientFor } from '@zitadel/client'
import { newSystemToken } from '@zitadel/client/node'
import type { Interceptor } from '@connectrpc/connect'
import { readFileSync, existsSync } from 'node:fs'
import type { H3Event } from 'h3'
import { getHeader } from 'h3'

export function makeReqCtx(orgId?: string): any {
  return {
    $typeName: 'zitadel.object.v2.RequestContext',
    resourceOwner: orgId ? { case: 'orgId', value: orgId } : { case: 'instance', value: true }
  }
}

interface ZitadelConfig {
  domain: string
  token: string
  keyFile: string
  externalDomain?: string
  audience?: string
  customHeaders?: Record<string, string>
}

let cachedEnv: Record<string, string> | null = null

function getDotenvConfig(): Record<string, string> {
  if (cachedEnv) return cachedEnv
  const env: Record<string, string> = { ...process.env } as Record<string, string>
  if (existsSync('/.env-file/.env')) {
    const content = readFileSync('/.env-file/.env', 'utf-8')
    for (const line of content.split('\n')) {
      const match = line.match(/^([^=]+)="?(.*?)"?$/)
      if (match) {
        let val = match[2]
        if (val !== undefined && match[1]) {
          val = val.replace(/\$\{([^}]+)\}/g, (m, key) => process.env[key] || env[key] || '')
          env[match[1]] = val
        }
      }
    }
  }
  cachedEnv = env
  return env
}

export function getZitadelConfig(): ZitadelConfig {
  const config = useRuntimeConfig()
  const env = getDotenvConfig()
  
  const customHeaders: Record<string, string> = {}
  if (env.CUSTOM_REQUEST_HEADERS) {
    env.CUSTOM_REQUEST_HEADERS.split(',').forEach(pair => {
      const [k, v] = pair.split(':')
      if (k && v) customHeaders[k.trim()] = v.trim()
    })
  }

  return {
    domain: env.ZITADEL_API_URL || env.ZITADEL_DOMAIN || (config.zitadelDomain as string),
    token: env.ZITADEL_SERVICE_USER_TOKEN || (config.zitadelServiceUserToken as string),
    keyFile: env.ZITADEL_LOGINCLIENT_KEYFILE || env.ZITADEL_SERVICE_USER_KEY_FILE || (config.zitadelServiceUserKeyFile as string),
    externalDomain: env.ZITADEL_EXTERNALDOMAIN || env.APP_DOMAIN,
    audience: env.AUDIENCE,
    customHeaders,
  }
}

let cachedAccessToken: string | null = null
let tokenExpirationTime = 0

async function getAccessToken(): Promise<string> {
  const { domain, token, keyFile } = getZitadelConfig()

  if (token && !keyFile) return token

  if (!keyFile) {
    throw new Error('ZITADEL_SERVICE_USER_KEY_FILE or ZITADEL_SERVICE_USER_TOKEN is required')
  }

  if (cachedAccessToken && Date.now() < tokenExpirationTime - 60000) {
    return cachedAccessToken
  }

  const config = getZitadelConfig()
  const rawKeyContent = readFileSync(keyFile, 'utf8')
  let privateKeyPem = rawKeyContent
  let fileClientId = null

  try {
    const parsed = JSON.parse(rawKeyContent)
    if (parsed.key) privateKeyPem = parsed.key
    if (parsed.clientId) fileClientId = parsed.clientId
  } catch (e) {
    // Not a JSON file, assume it's a raw PEM string
  }

  const clientId = process.env.ZITADEL_CLIENT_ID || fileClientId || 'login-client'
  const audience = config.audience || (config.externalDomain ? `https://${config.externalDomain}` : domain)

  // Ensure the key is in PKCS#8 format as expected by @zitadel/client/node -> jose
  const { createPrivateKey } = await import('node:crypto')
  const pkcs8KeyPem = createPrivateKey(privateKeyPem).export({ type: 'pkcs8', format: 'pem' }) as string

  cachedAccessToken = await newSystemToken({
    audience,
    subject: clientId,
    key: pkcs8KeyPem
  })
  
  tokenExpirationTime = Date.now() + 3500000
  return cachedAccessToken!
}

export function createServerTransport(token: string, event?: H3Event) {
  const config = getZitadelConfig()
  
  const authorizationInterceptor: Interceptor = (next) => (req) => {
    if (!req.header.get("Authorization")) {
      req.header.set("Authorization", `Bearer ${token}`)
    }
    return next(req)
  }

  const headerInterceptor: Interceptor = (next) => (req) => {
    if (config.externalDomain) {
      req.header.set("x-zitadel-instance-host", config.externalDomain)
      req.header.set("x-forwarded-host", config.externalDomain)
    }
    
    if (config.customHeaders) {
      for (const [k, v] of Object.entries(config.customHeaders)) {
        req.header.set(k, v)
      }
    }
    
    if (event) {
      const userAgent = getHeader(event, 'user-agent')
      if (userAgent) req.header.set('user-agent', userAgent)

      const xForwardedFor = getHeader(event, 'x-forwarded-for')
      if (xForwardedFor) req.header.set('x-forwarded-for', xForwardedFor)

      const acceptLanguage = getHeader(event, 'accept-language')
      if (acceptLanguage) req.header.set('accept-language', acceptLanguage)
    }

    return next(req)
  }

  return createConnectTransport({
    httpVersion: "1.1",
    baseUrl: config.domain,
    interceptors: [authorizationInterceptor, headerInterceptor],
  })
}

export async function getZitadelClient<T>(service: T, event?: H3Event) {
  const token = await getAccessToken()
  const transport = createServerTransport(token, event)
  return createClientFor(service as any)(transport)
}

export function sanitizeResponse(obj: any): any {
  if (obj === null || obj === undefined) return obj
  if (typeof obj === 'bigint') return obj.toString()
  if (typeof obj !== 'object') return obj
  if (Array.isArray(obj)) return obj.map(sanitizeResponse)
  const result: any = {}
  for (const key of Object.keys(obj)) {
    result[key] = sanitizeResponse(obj[key])
  }
  return result
}
