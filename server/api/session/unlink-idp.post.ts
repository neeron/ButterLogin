export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { sessionId, sessionToken, idpId, linkedUserId } = body

  if (!sessionId || !sessionToken || !idpId || !linkedUserId) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID, token, idpId, and linkedUserId are required' })
  }

  try {
    const res = await getZitadelSession(event, sessionId, sessionToken) as any
    const session = res.session
    const userId = session?.factors?.user?.id

    if (!userId) {
      throw createError({ statusCode: 401, statusMessage: 'Invalid session user' })
    }

    await removeIDPLink(event, userId, idpId, linkedUserId)

    return { success: true }
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to unlink IDP account'
    throw createError({ statusCode, statusMessage: message })
  }
})
