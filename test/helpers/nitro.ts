import { vi } from 'vitest'
import { createError, createEvent, type H3Event } from 'h3'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'

export interface MockEventOptions {
  headers?: Record<string, string>
  url?: string
  method?: string
  body?: unknown
}

/**
 * Creates a lightweight H3Event backed by minimal Node req/res objects so
 * h3 helpers like `getHeader`, `getCookie`, `setCookie`, and `readBody` work authentically.
 */
export function createMockEvent(options: MockEventOptions = {}): H3Event {
  const normalizedHeaders: Record<string, string> = {}
  for (const [k, v] of Object.entries(options.headers || {})) {
    normalizedHeaders[k.toLowerCase()] = v
  }

  let req: IncomingMessage
  if (options.body !== undefined) {
    const raw = typeof options.body === 'string' ? options.body : JSON.stringify(options.body)
    if (!normalizedHeaders['content-type']) {
      normalizedHeaders['content-type'] = 'application/json'
    }
    if (!normalizedHeaders['content-length']) {
      normalizedHeaders['content-length'] = String(Buffer.byteLength(raw))
    }
    const stream = Readable.from([Buffer.from(raw, 'utf-8')]) as unknown as IncomingMessage
    stream.headers = normalizedHeaders
    stream.url = options.url || '/'
    stream.method = options.method || 'POST'
    req = stream
  } else {
    req = {
      headers: normalizedHeaders,
      url: options.url || '/',
      method: options.method || 'GET',
    } as unknown as IncomingMessage
  }

  const responseHeaders: Record<string, string | string[]> = {}
  const res = {
    statusCode: 200,
    getHeader: (name: string) => responseHeaders[name.toLowerCase()],
    setHeader: (name: string, value: string | string[]) => {
      responseHeaders[name.toLowerCase()] = value
    },
    getHeaders: () => responseHeaders,
  } as unknown as ServerResponse

  return createEvent(req, res)
}

export function createDefaultRuntimeConfig() {
  return {
    zitadelDomain: '',
    zitadelServiceUserToken: '',
    zitadelServiceUserKeyFile: '',
    app: { baseURL: '/' },
    public: {
      appDomain: 'localhost',
      zitadelDomain: '',
    },
  }
}

/**
 * Stubs Nitro/H3 auto-imports on `globalThis` for isolated Node unit tests.
 */
export function setupNitroGlobals(overrides: Record<string, any> = {}) {
  const globals: Record<string, any> = {
    defineEventHandler: (fn: any) => fn,
    createError,
    readBody: vi.fn(),
    getQuery: vi.fn(() => ({})),
    getHeader: vi.fn((event: any, name: string) => {
      return event?.node?.req?.headers?.[name.toLowerCase()]
    }),
    getCookie: vi.fn((event: any, name: string) => {
      const cookieHeader = event?.node?.req?.headers?.cookie
      if (!cookieHeader) return undefined
      const parts = String(cookieHeader).split(';')
      for (const part of parts) {
        const [k, ...rest] = part.trim().split('=')
        if (k === name) return rest.join('=')
      }
      return undefined
    }),
    setCookie: vi.fn(),
    useRuntimeConfig: vi.fn(() => createDefaultRuntimeConfig()),
    ...overrides,
  }

  for (const [key, value] of Object.entries(globals)) {
    vi.stubGlobal(key, value)
  }

  return globals
}
