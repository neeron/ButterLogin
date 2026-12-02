export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { sessionId, sessionToken } = body

  if (!sessionId || !sessionToken) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID and token are required' })
  }

  try {
    const res = await getZitadelSession(event, sessionId, sessionToken) as any
    const session = res.session
    const userId = session?.factors?.user?.id

    let linkedIdps = []
    let userData = null
    if (userId) {
      try {
        const idpRes = await listIDPLinks(event, userId)
        linkedIdps = idpRes.result || []
      } catch (err) {
        console.error('Failed to fetch linked IDPs:', err)
      }
      try {
        const userRes = await getUserByID(event, userId)
        userData = userRes.user || null
      } catch (err) {
        console.error('Failed to fetch user data:', err)
      }
    }

    return {
      session,
      linkedIdps,
      userData
    }
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 401
    const message = error?.data?.message || error?.message || 'Invalid session'
    throw createError({ statusCode, statusMessage: message })
  }
})
