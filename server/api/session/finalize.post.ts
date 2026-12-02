export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { authRequestId, sessionId, sessionToken, samlRequestId } = body

  if (!sessionId || !sessionToken) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID and token are required' })
  }

  try {
    if (samlRequestId) {
      const result = await finalizeSamlAuth(event, samlRequestId, sessionId, sessionToken)
      return result
    } else if (authRequestId) {
      const result = await finalizeAuth(event, authRequestId, sessionId, sessionToken)
      return result
    } else {
      throw createError({ statusCode: 400, statusMessage: 'Either authRequestId or samlRequestId is required' })
    }
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to finalize authentication'
    throw createError({ statusCode, statusMessage: message })
  }
})
