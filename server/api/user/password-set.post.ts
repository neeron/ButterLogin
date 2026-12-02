export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { userId, loginName, code, newPassword, initial, sessionId, sessionToken } = body || {}

  if (!newPassword || typeof newPassword !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'New password is required.' })
  }

  let resolvedUserId: string | undefined = userId ? String(userId).trim() : undefined

  try {
    if (!resolvedUserId && loginName && String(loginName).trim()) {
      const searchResult = await searchUsers(event, String(loginName).trim()) as any
      if (searchResult?.result?.length !== 1) {
        throw createError({ statusCode: 400, statusMessage: 'User not found.' })
      }
      resolvedUserId = searchResult.result[0].id || searchResult.result[0].userId
    }

    if (!resolvedUserId) {
      throw createError({ statusCode: 400, statusMessage: 'User ID or login name is required.' })
    }

    const trimmedCode = code ? String(code).trim() : ''

    if (trimmedCode) {
      await setUserPassword(event, resolvedUserId, newPassword, trimmedCode)
    } else if (initial === true) {
      if (!sessionId || !sessionToken) {
        throw createError({ statusCode: 403, statusMessage: 'Active session is required for initial password setup.' })
      }

      const sessionRes = await getZitadelSession(event, String(sessionId), String(sessionToken)) as any
      if (sessionRes?.session?.factors?.user?.id !== resolvedUserId) {
        throw createError({ statusCode: 403, statusMessage: 'Session does not match user.' })
      }

      const methodsRes = await listAuthMethods(event, resolvedUserId) as any
      if (methodsRes?.authMethodTypes?.includes('AUTHENTICATION_METHOD_TYPE_PASSWORD')) {
        throw createError({
          statusCode: 403,
          statusMessage: 'Password is already configured. Use a verification code or current password to change it.',
        })
      }

      await setUserPassword(event, resolvedUserId, newPassword)
    } else {
      throw createError({ statusCode: 400, statusMessage: 'Verification code is required.' })
    }

    return { success: true }
  } catch (error: any) {
    if (error?.statusCode) throw error
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to set password.'
    throw createError({ statusCode, statusMessage: message })
  }
})
