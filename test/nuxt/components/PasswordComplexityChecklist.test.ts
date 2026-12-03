import { describe, it, expect } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import PasswordComplexityChecklist from '~/components/PasswordComplexityChecklist.vue'

describe('PasswordComplexityChecklist', () => {
  it('renders nothing when settings is null', async () => {
    const wrapper = await mountSuspended(PasswordComplexityChecklist, {
      props: { password: 'abc', settings: null },
    })
    expect(wrapper.find('ul').exists()).toBe(false)
  })

  it('renders rules with met/unmet classes and icons and updates reactively', async () => {
    const settings = {
      minLength: 8,
      requiresUppercase: true,
      requiresLowercase: true,
      requiresNumber: true,
      requiresSymbol: false,
    }

    const wrapper = await mountSuspended(PasswordComplexityChecklist, {
      props: { password: 'abc', settings },
    })

    const items = wrapper.findAll('li')
    expect(items).toHaveLength(4)
    expect(items[0]!.text()).toContain('At least 8 characters')
    expect(items[0]!.classes()).toContain('text-ink-muted')
    expect(items[0]!.find('.i-lucide-circle').exists()).toBe(true)

    // Lowercase is met
    expect(items[2]!.classes()).toContain('text-success')
    expect(items[2]!.find('.i-lucide-check').exists()).toBe(true)

    await wrapper.setProps({ password: 'Abcdef12' })
    const updatedItems = wrapper.findAll('li')
    expect(updatedItems.every((li) => li.classes().includes('text-success'))).toBe(true)
    expect(updatedItems.every((li) => li.find('.i-lucide-check').exists())).toBe(true)
  })
})
