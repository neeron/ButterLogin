import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { clearNuxtState } from '#imports'
import LoginTotp from '~/components/LoginTotp.vue'
import { useAuth } from '~/composables/useAuth'

describe('LoginTotp', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    clearNuxtState()
    vi.clearAllMocks()
    fetchMock = vi.fn().mockResolvedValue({ sessionToken: 't2', session: { factors: {} } })
    vi.stubGlobal('$fetch', fetchMock)

    const { sessionState, currentStep } = useAuth()
    sessionState.value = { sessionId: 's1', sessionToken: 't1' }
    currentStep.value = 'totp'
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sanitizes non-digits, disables Verify until 6 digits, and auto-submits on 6th digit', async () => {
    const wrapper = await mountSuspended(LoginTotp)
    const input = wrapper.find('#totp-code')
    const submitBtn = wrapper.find('#btn-verify-totp')

    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(true)

    await input.setValue('12ab34')
    expect((input.element as HTMLInputElement).value).toBe('1234')
    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(true)
    expect(fetchMock).not.toHaveBeenCalled()

    await input.setValue('12345678')
    expect((input.element as HTMLInputElement).value).toBe('123456')
    expect(fetchMock).toHaveBeenCalledWith('/api/session/totp', {
      method: 'POST',
      body: { sessionId: 's1', sessionToken: 't1', code: '123456' },
    })
  })

  it('navigates back to password when Back button is clicked', async () => {
    const { currentStep } = useAuth()
    const wrapper = await mountSuspended(LoginTotp)
    await wrapper.find('#btn-back-totp').trigger('click')
    expect(currentStep.value).toBe('password')
  })
})
