import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setupNitroGlobals, createMockEvent } from '../../../helpers/nitro'
import {
  createSession,
  updateZitadelSession,
  getZitadelSession,
  deleteSession,
} from '../../../../server/utils/zitadel/session'

describe('server/utils/zitadel/session', () => {
  const mockClient = {
    createSession: vi.fn(),
    setSession: vi.fn(),
    getSession: vi.fn(),
    deleteSession: vi.fn(),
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

  describe('createSession', () => {
    it('creates session by userId (preferring userId over loginName) and sets fingerprintId cookie if absent', async () => {
      mockClient.createSession.mockResolvedValue({ sessionId: 's1', sessionToken: 't1' })
      const event = createMockEvent({
        headers: {
          'user-agent': 'Mozilla/5.0',
          'x-forwarded-for': '10.0.0.1',
        },
      })

      const res = await createSession(event, 'alice', 'user-123')
      expect(res).toEqual({ sessionId: 's1', sessionToken: 't1' })

      const callArg = mockClient.createSession.mock.calls[0][0]
      expect(callArg.checks).toEqual({
        user: { search: { case: 'userId', value: 'user-123' } },
      })
      expect(callArg.userAgent.ip).toBe('10.0.0.1')
      expect(callArg.userAgent.header).toEqual({
        'user-agent': { values: ['Mozilla/5.0'] },
      })
      expect(callArg.userAgent.fingerprintId).toBeTruthy()
      expect(event.node.res.getHeader('set-cookie')).toBeDefined()
    })

    it('creates session by loginName, reuses existing fingerprintId cookie, and attaches idpIntent', async () => {
      mockClient.createSession.mockResolvedValue({ sessionId: 's2', sessionToken: 't2' })
      const event = createMockEvent({
        headers: {
          cookie: 'fingerprintId=existing-fp-123',
        },
      })

      await createSession(event, 'bob', null, 'intent-1', 'intent-tok')
      const callArg = mockClient.createSession.mock.calls[0][0]
      expect(callArg.checks).toEqual({
        user: { search: { case: 'loginName', value: 'bob' } },
        idpIntent: { idpIntentId: 'intent-1', idpIntentToken: 'intent-tok' },
      })
      expect(callArg.userAgent.fingerprintId).toBe('existing-fp-123')
      expect(callArg.userAgent.header).toEqual({})
    })
  })

  describe('updateZitadelSession', () => {
    it('passes checks and omits challenges when undefined', async () => {
      mockClient.setSession.mockResolvedValue({ sessionToken: 'new-tok' })
      const event = createMockEvent()

      const res = await updateZitadelSession(event, 's1', 't1', { password: { password: 'pw' } })
      expect(res).toEqual({ sessionToken: 'new-tok' })
      expect(mockClient.setSession).toHaveBeenCalledWith({
        sessionId: 's1',
        sessionToken: 't1',
        checks: { password: { password: 'pw' } },
      })
    })

    it('includes challenges when provided', async () => {
      mockClient.setSession.mockResolvedValue({ challenges: {} })
      const event = createMockEvent()

      await updateZitadelSession(event, 's1', 't1', null, { webAuthN: { domain: 'example.com' } })
      expect(mockClient.setSession).toHaveBeenCalledWith({
        sessionId: 's1',
        sessionToken: 't1',
        challenges: { webAuthN: { domain: 'example.com' } },
      })
    })
  })

  describe('getZitadelSession', () => {
    it('passes x-zitadel-session-token header', async () => {
      mockClient.getSession.mockResolvedValue({ session: { id: 's1' } })
      const event = createMockEvent()

      const res = await getZitadelSession(event, 's1', 'tok-abc')
      expect(res).toEqual({ session: { id: 's1' } })
      expect(mockClient.getSession).toHaveBeenCalledWith(
        { sessionId: 's1' },
        { headers: { 'x-zitadel-session-token': 'tok-abc' } }
      )
    })
  })

  describe('deleteSession', () => {
    it('calls client.deleteSession with sessionId and sessionToken', async () => {
      mockClient.deleteSession.mockResolvedValue({ details: {} })
      const event = createMockEvent()

      const res = await deleteSession(event, 's1', 'tok-abc')
      expect(res).toEqual({ details: {} })
      expect(mockClient.deleteSession).toHaveBeenCalledWith({
        sessionId: 's1',
        sessionToken: 'tok-abc',
      })
    })
  })
})
