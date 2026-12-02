export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { sessionId, sessionToken, code } = body

  if (!sessionId || !sessionToken || !code) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID, token, and TOTP code are required' })
  }

  try {
    const result = await updateZitadelSession(event, sessionId, sessionToken, {
      totp: { code },
    })
    return result
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'TOTP verification failed'
    throw createError({ statusCode, statusMessage: message })
  }
})
