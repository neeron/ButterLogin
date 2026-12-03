import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { clearNuxtState } from '#imports'
import LoginAccountPicker from '~/components/LoginAccountPicker.vue'
import { useAuth } from '~/composables/useAuth'

mockNuxtImport('useCookie', () => (name: string, opts?: any) => useState(`mock-cookie:${name}`, opts?.default))

describe('LoginAccountPicker', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    clearNuxtState()
    vi.clearAllMocks()
    fetchMock = vi.fn().mockResolvedValue({})
    vi.stubGlobal('$fetch', fetchMock)

    const { sessionState, sessionCookie, knownSessionsCookie, currentStep } = useAuth()
    sessionState.value = null
    sessionCookie.value = null
    knownSessionsCookie.value = []
    currentStep.value = 'account-picker'
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('renders known sessions and signs out an active account', async () => {
    const { knownSessionsCookie, sessionState, sessionCookie } = useAuth()
    sessionState.value = { sessionId: 's1', sessionToken: 't1' }
    sessionCookie.value = { sessionId: 's1', sessionToken: 't1' }
    knownSessionsCookie.value = [
      { sessionId: 's1', sessionToken: 't1', loginName: 'alice@example.com', displayName: 'Alice' },
      { sessionId: 's2', sessionToken: null, loginName: 'bob@example.com', displayName: 'Bob' },
    ]

    const wrapper = await mountSuspended(LoginAccountPicker)
    expect(wrapper.text()).toContain('Alice')
    expect(wrapper.text()).toContain('alice@example.com')
    expect(wrapper.text()).toContain('Signed out')

    await wrapper.find('button[title="Sign out"]').trigger('click')
    expect(fetchMock).toHaveBeenCalledWith('/api/session/logout', {
      method: 'POST',
      body: { sessionId: 's1', sessionToken: 't1' },
    })
    expect(sessionState.value).toBeNull()
    expect(sessionCookie.value).toBeNull()
    expect(knownSessionsCookie.value[0].sessionToken).toBeNull()
  })

  it('removes a signed-out account and switches to username when list becomes empty', async () => {
    const { knownSessionsCookie, currentStep } = useAuth()
    knownSessionsCookie.value = [
      { sessionId: 's2', sessionToken: null, loginName: 'bob@example.com', displayName: 'Bob' },
    ]

    const wrapper = await mountSuspended(LoginAccountPicker)
    await wrapper.find('button[title="Remove account"]').trigger('click')
    expect(knownSessionsCookie.value).toEqual([])
    expect(currentStep.value).toBe('username')
  })

  it('Use another account clears sessionState while preserving sessionCookie and switches to username', async () => {
    const { knownSessionsCookie, sessionState, sessionCookie, currentStep } = useAuth()
    sessionState.value = { sessionId: 's1', sessionToken: 't1' }
    sessionCookie.value = { sessionId: 's1', sessionToken: 't1' }
    knownSessionsCookie.value = [
      { sessionId: 's1', sessionToken: 't1', loginName: 'alice@example.com', displayName: 'Alice' },
    ]

    const wrapper = await mountSuspended(LoginAccountPicker)
    const addBtn = wrapper.findAll('button').find((b) => b.text().includes('Use another account'))!
    await addBtn.trigger('click')

    expect(sessionState.value).toBeNull()
    expect(sessionCookie.value).toEqual({ sessionId: 's1', sessionToken: 't1' })
    expect(currentStep.value).toBe('username')
  })
})
