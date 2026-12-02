export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { sessionId, sessionToken, credentialAssertionData } = body

  if (!sessionId || !sessionToken || !credentialAssertionData) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID, token, and credential assertion data are required' })
  }

  try {
    const result = await updateZitadelSession(event, sessionId, sessionToken, {
      webAuthN: { credentialAssertionData },
    })
    return result
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Passkey verification failed'
    throw createError({ statusCode, statusMessage: message })
  }
})
