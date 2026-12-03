import { describe, it, expect } from 'vitest'
import { evaluatePasswordComplexity } from '~/utils/password'
import type { PasswordComplexitySettings } from '~/types/auth'

describe('evaluatePasswordComplexity', () => {
  it('handles null settings by requiring non-empty password', () => {
    expect(evaluatePasswordComplexity('', null)).toEqual({
      rules: [],
      isValid: false,
    })
    expect(evaluatePasswordComplexity('a', null)).toEqual({
      rules: [],
      isValid: true,
    })
  })

  it('handles settings with all flags false and minLength 0', () => {
    const settings: PasswordComplexitySettings = {
      minLength: 0,
      requiresUppercase: false,
      requiresLowercase: false,
      requiresNumber: false,
      requiresSymbol: false,
    }
    expect(evaluatePasswordComplexity('', settings)).toEqual({
      rules: [],
      isValid: false,
    })
    expect(evaluatePasswordComplexity('x', settings)).toEqual({
      rules: [],
      isValid: true,
    })
  })

  it('evaluates minLength boundary conditions', () => {
    const settings: PasswordComplexitySettings = {
      minLength: 8,
      requiresUppercase: false,
      requiresLowercase: false,
      requiresNumber: false,
      requiresSymbol: false,
    }

    const tooShort = evaluatePasswordComplexity('1234567', settings)
    expect(tooShort.isValid).toBe(false)
    expect(tooShort.rules).toEqual([
      { key: 'minLength', label: 'At least 8 characters', met: false },
    ])

    const exact = evaluatePasswordComplexity('12345678', settings)
    expect(exact.isValid).toBe(true)
    expect(exact.rules).toEqual([
      { key: 'minLength', label: 'At least 8 characters', met: true },
    ])
  })

  it('evaluates uppercase, lowercase, number, and symbol rules individually', () => {
    const base: PasswordComplexitySettings = {
      minLength: 0,
      requiresUppercase: false,
      requiresLowercase: false,
      requiresNumber: false,
      requiresSymbol: false,
    }

    expect(evaluatePasswordComplexity('abc', { ...base, requiresUppercase: true }).isValid).toBe(false)
    expect(evaluatePasswordComplexity('aBc', { ...base, requiresUppercase: true }).isValid).toBe(true)

    expect(evaluatePasswordComplexity('ABC', { ...base, requiresLowercase: true }).isValid).toBe(false)
    expect(evaluatePasswordComplexity('ABc', { ...base, requiresLowercase: true }).isValid).toBe(true)

    expect(evaluatePasswordComplexity('abc', { ...base, requiresNumber: true }).isValid).toBe(false)
    expect(evaluatePasswordComplexity('ab3', { ...base, requiresNumber: true }).isValid).toBe(true)

    expect(evaluatePasswordComplexity('abc123', { ...base, requiresSymbol: true }).isValid).toBe(false)
    expect(evaluatePasswordComplexity('abc!123', { ...base, requiresSymbol: true }).isValid).toBe(true)
    expect(evaluatePasswordComplexity('abc 123', { ...base, requiresSymbol: true }).isValid).toBe(true)
  })

  it('evaluates combined complexity settings accurately', () => {
    const settings: PasswordComplexitySettings = {
      minLength: 10,
      requiresUppercase: true,
      requiresLowercase: true,
      requiresNumber: true,
      requiresSymbol: true,
    }

    const partial = evaluatePasswordComplexity('Abcdefghij', settings)
    expect(partial.isValid).toBe(false)
    expect(partial.rules).toEqual([
      { key: 'minLength', label: 'At least 10 characters', met: true },
      { key: 'uppercase', label: 'At least one uppercase letter', met: true },
      { key: 'lowercase', label: 'At least one lowercase letter', met: true },
      { key: 'number', label: 'At least one number', met: false },
      { key: 'symbol', label: 'At least one symbol', met: false },
    ])

    const valid = evaluatePasswordComplexity('Abcdefg1!z', settings)
    expect(valid.isValid).toBe(true)
    expect(valid.rules.every(r => r.met)).toBe(true)
  })
})
