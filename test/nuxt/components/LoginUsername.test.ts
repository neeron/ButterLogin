import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { clearNuxtState } from '#imports'
import LoginUsername from '~/components/LoginUsername.vue'
import { useAuth } from '~/composables/useAuth'

describe('LoginUsername', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    clearNuxtState()
    vi.clearAllMocks()
    fetchMock = vi.fn().mockResolvedValue({ identityProviders: [] })
    vi.stubGlobal('$fetch', fetchMock)

    const { sessionCookie, knownSessionsCookie } = useAuth()
    sessionCookie.value = null
    knownSessionsCookie.value = []
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('disables Continue button when empty/whitespace and submits trimmed username', async () => {
    fetchMock
      .mockResolvedValueOnce({ identityProviders: [] }) // fetchActiveIdps on mount
      .mockResolvedValueOnce({
        sessionId: 's1',
        sessionToken: 't1',
        session: { factors: { user: { id: 'u1', loginName: 'alice' } } },
      })
      .mockResolvedValueOnce({ authMethodTypes: ['AUTHENTICATION_METHOD_TYPE_PASSWORD'] })

    const wrapper = await mountSuspended(LoginUsername)
    const submitBtn = wrapper.find('#btn-continue')
    const input = wrapper.find('#login-name')

    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(true)

    await input.setValue('   ')
    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(true)

    await input.setValue('  alice@example.com  ')
    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(false)

    await wrapper.find('#login-username-form').trigger('submit')
    expect(fetchMock).toHaveBeenCalledWith('/api/session/create', {
      method: 'POST',
      body: { loginName: 'alice@example.com', idpIntentId: undefined, idpIntentToken: undefined },
    })
  })

  it('shows SAML badge when samlRequestId is set and account-picker link when knownSessionsCookie has entries', async () => {
    const { samlRequestId, knownSessionsCookie, currentStep } = useAuth()
    samlRequestId.value = 'saml-123'
    knownSessionsCookie.value = [
      { sessionId: 's1', sessionToken: 't1', loginName: 'alice', displayName: 'Alice' },
    ]

    const wrapper = await mountSuspended(LoginUsername)
    expect(wrapper.find('.saml-badge').exists()).toBe(true)
    expect(wrapper.text()).toContain('SAML request')

    const pickerLink = wrapper.find('a.auth-footer-link')
    expect(pickerLink.exists()).toBe(true)
    await pickerLink.trigger('click')
    expect(currentStep.value).toBe('account-picker')
  })

  it('renders active IDPs and calls startIdpLogin on click', async () => {
    fetchMock.mockResolvedValueOnce({
      identityProviders: [{ id: 'idp-google', name: 'Google' }],
    })
    fetchMock.mockResolvedValueOnce({
      nextStep: { case: 'authUrl', value: '' },
    })

    const wrapper = await mountSuspended(LoginUsername)
    await vi.waitFor(() => {
      expect(wrapper.text()).toContain('Continue with Google')
    })

    const idpBtn = wrapper.findAll('button').find((b) => b.text().includes('Continue with Google'))!
    await idpBtn.trigger('click')

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/idp/start',
      expect.objectContaining({
        method: 'POST',
        body: expect.objectContaining({ idpId: 'idp-google' }),
      })
    )
  })
})
