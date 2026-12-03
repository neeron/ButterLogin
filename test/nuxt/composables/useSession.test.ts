import { describe, it, expect, beforeEach } from 'vitest'
import { clearNuxtState } from '#imports'
import { hasVerifiedAuthFactor, useSession } from '~/composables/useSession'

describe('useSession', () => {
  beforeEach(() => {
    clearNuxtState()
    const { sessionCookie, knownSessionsCookie } = useSession()
    sessionCookie.value = null
    knownSessionsCookie.value = []
  })

  describe('hasVerifiedAuthFactor', () => {
    it('returns false for null, undefined, empty object, or user-only factor', () => {
      expect(hasVerifiedAuthFactor(null)).toBe(false)
      expect(hasVerifiedAuthFactor(undefined)).toBe(false)
      expect(hasVerifiedAuthFactor({})).toBe(false)
      expect(
        hasVerifiedAuthFactor({
          user: { verifiedAt: '2026-01-01', id: 'u1', loginName: 'alice', displayName: 'Alice' },
        })
      ).toBe(false)
    })

    it('returns true for each supported authentication factor', () => {
      expect(hasVerifiedAuthFactor({ password: { verifiedAt: '2026-01-01' } })).toBe(true)
      expect(hasVerifiedAuthFactor({ webAuthN: { verifiedAt: '2026-01-01', userVerified: true } })).toBe(true)
      expect(hasVerifiedAuthFactor({ intent: { verifiedAt: '2026-01-01' } })).toBe(true)
      expect(hasVerifiedAuthFactor({ totp: { verifiedAt: '2026-01-01' } })).toBe(true)
      expect(hasVerifiedAuthFactor({ otpSms: { verifiedAt: '2026-01-01' } })).toBe(true)
      expect(hasVerifiedAuthFactor({ otpEmail: { verifiedAt: '2026-01-01' } })).toBe(true)
    })
  })

  describe('upsertKnownSession / removeKnownSession / invalidateKnownSession', () => {
    it('inserts and updates known sessions without duplicates', () => {
      const { knownSessionsCookie, upsertKnownSession } = useSession()

      upsertKnownSession(null)
      upsertKnownSession({ sessionId: '', sessionToken: 't' })
      expect(knownSessionsCookie.value).toEqual([])

      upsertKnownSession({
        sessionId: 's1',
        sessionToken: 't1',
        loginName: 'alice',
        displayName: 'Alice',
        factors: { user: { verifiedAt: '2026-01-01', id: 'u1', loginName: 'alice', displayName: 'Alice', avatarUrl: 'https://img/a.png' } },
      })
      expect(knownSessionsCookie.value).toHaveLength(1)
      expect(knownSessionsCookie.value[0]).toEqual({
        sessionId: 's1',
        sessionToken: 't1',
        loginName: 'alice',
        displayName: 'Alice',
        avatarUrl: 'https://img/a.png',
      })

      upsertKnownSession({
        sessionId: 's1',
        sessionToken: 't2',
        loginName: 'alice',
        displayName: 'Alice Updated',
      })
      expect(knownSessionsCookie.value).toHaveLength(1)
      expect(knownSessionsCookie.value[0].sessionToken).toBe('t2')
      expect(knownSessionsCookie.value[0].displayName).toBe('Alice Updated')
    })

    it('removes only matching sessionId', () => {
      const { knownSessionsCookie, upsertKnownSession, removeKnownSession } = useSession()
      upsertKnownSession({ sessionId: 's1', sessionToken: 't1', loginName: 'a', displayName: 'A' })
      upsertKnownSession({ sessionId: 's2', sessionToken: 't2', loginName: 'b', displayName: 'B' })

      removeKnownSession('s1')
      expect(knownSessionsCookie.value.map((s) => s.sessionId)).toEqual(['s2'])
    })

    it('invalidates sessionToken while preserving metadata and ignores unknown ids', () => {
      const { knownSessionsCookie, upsertKnownSession, invalidateKnownSession } = useSession()
      upsertKnownSession({ sessionId: 's1', sessionToken: 't1', loginName: 'a', displayName: 'A' })

      invalidateKnownSession('non-existent')
      expect(knownSessionsCookie.value[0].sessionToken).toBe('t1')

      invalidateKnownSession('s1')
      expect(knownSessionsCookie.value[0]).toMatchObject({
        sessionId: 's1',
        sessionToken: null,
        loginName: 'a',
        displayName: 'A',
      })
    })
  })
})
