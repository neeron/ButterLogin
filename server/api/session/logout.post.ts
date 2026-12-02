export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { sessionId, sessionToken } = body

  if (!sessionId || !sessionToken) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID and token are required' })
  }

  try {
    const result = await deleteSession(event, sessionId, sessionToken)
    return { success: true }
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to logout'
    throw createError({ statusCode, statusMessage: message })
  }
})
