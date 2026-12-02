export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { sessionId, sessionToken, password } = body

  if (!sessionId || !sessionToken || !password) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID, token, and password are required' })
  }

  try {
    const result = await updateZitadelSession(event, sessionId, sessionToken, {
      password: { password },
    })
    return result
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Password verification failed'
    throw createError({ statusCode, statusMessage: message })
  }
})
