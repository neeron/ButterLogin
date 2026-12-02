export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { loginName, idpIntentId, idpIntentToken } = body

  if (!loginName && (!idpIntentId || !idpIntentToken)) {
    throw createError({ statusCode: 400, statusMessage: 'Login name or IDP intent is required' })
  }

  try {
    let result

    if (idpIntentId && idpIntentToken) {
      // Fetch the IDP intent to see if there's an associated user
      const intentDetails = await retrieveIdentityProviderIntent(event, idpIntentId, idpIntentToken) as any
      const userId = intentDetails?.userId || null

      if (!userId) {
        throw createError({ statusCode: 400, statusMessage: 'User must be created or linked manually first' })
      }

      result = await createSession(event, null, userId, idpIntentId, idpIntentToken) as any
    } else {
      // First, try to find the user by loginName or email
      const searchResult = await searchUsers(event, loginName) as any

      if (searchResult?.result?.length === 1) {
        // Found exactly one user, create session by userId
        const userId = searchResult.result[0].id || searchResult.result[0].userId
        result = await createSession(event, null, userId) as any
      } else {
        // Fallback to strict loginName check
        result = await createSession(event, loginName) as any
      }
    }

    // Fetch the session details to get the userId and factors
    const sessionDetails = await getZitadelSession(event, result.sessionId, result.sessionToken) as any
    
    return {
      ...result,
      session: sessionDetails.session
    }
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to create session'
    throw createError({ statusCode, statusMessage: message })
  }
})
