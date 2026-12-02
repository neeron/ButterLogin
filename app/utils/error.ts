export function formatAuthError(err: any, defaultMessage: string = 'Authentication failed.'): { message: string, code?: string } {
  return {
    message: err?.data?.statusMessage || err?.statusMessage || defaultMessage,
    code: err?.statusCode?.toString()
  }
}
