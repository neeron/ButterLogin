import { describe, it, expect } from 'vitest'
import { formatAuthError } from '~/utils/error'

describe('formatAuthError', () => {
  it('prioritizes err.data.statusMessage over err.statusMessage', () => {
    const err = {
      statusCode: 401,
      statusMessage: 'Top-level message',
      data: {
        statusMessage: 'Nested data message',
      },
    }
    expect(formatAuthError(err)).toEqual({
      message: 'Nested data message',
      code: '401',
    })
  })

  it('falls back to err.statusMessage when err.data.statusMessage is absent', () => {
    const err = {
      statusCode: 403,
      statusMessage: 'Forbidden',
    }
    expect(formatAuthError(err)).toEqual({
      message: 'Forbidden',
      code: '403',
    })
  })

  it('falls back to provided defaultMessage or built-in default', () => {
    expect(formatAuthError({}, 'Custom fallback')).toEqual({
      message: 'Custom fallback',
      code: undefined,
    })
    expect(formatAuthError(null)).toEqual({
      message: 'Authentication failed.',
      code: undefined,
    })
    expect(formatAuthError(undefined)).toEqual({
      message: 'Authentication failed.',
      code: undefined,
    })
  })
})
