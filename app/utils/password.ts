import type { PasswordComplexitySettings } from '~/types/auth'

export interface PasswordRuleResult {
  key: string
  label: string
  met: boolean
}

export function evaluatePasswordComplexity(
  password: string,
  settings: PasswordComplexitySettings | null
): { rules: PasswordRuleResult[]; isValid: boolean } {
  if (!settings) {
    return {
      rules: [],
      isValid: password.length > 0,
    }
  }

  const rules: PasswordRuleResult[] = []

  if (settings.minLength > 0) {
    rules.push({
      key: 'minLength',
      label: `At least ${settings.minLength} characters`,
      met: password.length >= settings.minLength,
    })
  }

  if (settings.requiresUppercase) {
    rules.push({
      key: 'uppercase',
      label: 'At least one uppercase letter',
      met: /[A-Z]/.test(password),
    })
  }

  if (settings.requiresLowercase) {
    rules.push({
      key: 'lowercase',
      label: 'At least one lowercase letter',
      met: /[a-z]/.test(password),
    })
  }

  if (settings.requiresNumber) {
    rules.push({
      key: 'number',
      label: 'At least one number',
      met: /[0-9]/.test(password),
    })
  }

  if (settings.requiresSymbol) {
    rules.push({
      key: 'symbol',
      label: 'At least one symbol',
      met: /[^A-Za-z0-9]/.test(password),
    })
  }

  const isValid = rules.length > 0 ? rules.every(r => r.met) : password.length > 0
  return { rules, isValid }
}
