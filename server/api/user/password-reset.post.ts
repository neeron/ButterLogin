export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { userId, loginName, organization, requestId, samlRequest } = body || {}

  if (!userId && (!loginName || !String(loginName).trim())) {
    throw createError({ statusCode: 400, statusMessage: 'Login name or user ID is required.' })
  }

  try {
    try {
      const settings = await getLoginSettings(event, requestId, organization)
      if (settings && (settings.allowUsernamePassword === false || settings.hidePasswordReset === true)) {
        throw createError({ statusCode: 403, statusMessage: 'Password reset is disabled by your organization policy.' })
      }
    } catch (policyErr: any) {
      if (policyErr?.statusCode === 403) throw policyErr
      console.warn('Failed to check login settings for password reset:', policyErr)
    }

    let resolvedUserId: string | undefined = userId ? String(userId).trim() : undefined
    let resolvedLoginName: string | undefined = loginName ? String(loginName).trim() : undefined

    if (!resolvedUserId && resolvedLoginName) {
      const searchResult = await searchUsers(event, resolvedLoginName) as any
      if (searchResult?.result?.length !== 1) {
        // Return neutral success to avoid account enumeration
        return { success: true }
      }
      const matchedUser = searchResult.result[0]
      resolvedUserId = matchedUser.id || matchedUser.userId
      resolvedLoginName = matchedUser.preferredLoginName || resolvedLoginName
    }

    if (!resolvedUserId) {
      return { success: true }
    }

    const host =
      process.env.APP_DOMAIN ||
      getHeader(event, 'x-forwarded-host') ||
      getHeader(event, 'host') ||
      useRuntimeConfig().public.appDomain

    const forwardedProto = getHeader(event, 'x-forwarded-proto')?.split(',')[0]?.trim()
    const proto = forwardedProto || (/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https')

    const rawBase = useRuntimeConfig().app.baseURL || '/'
    const basePath = rawBase === '/' ? '' : rawBase.replace(/\/$/, '')

    const extraParams = new URLSearchParams()
    if (requestId) extraParams.set('requestId', String(requestId))
    if (samlRequest) extraParams.set('samlRequest', String(samlRequest))
    if (resolvedLoginName) extraParams.set('loginName', resolvedLoginName)

    const extraQuery = extraParams.toString() ? `&${extraParams.toString()}` : ''
    // Keep Zitadel Go template placeholders unencoded so Zitadel substitutes them
    const urlTemplate = `${proto}://${host}${basePath}/password/set?userId={{.UserID}}&code={{.Code}}&organization={{.OrgID}}${extraQuery}`

    await requestPasswordReset(event, resolvedUserId, urlTemplate)
    return { success: true }
  } catch (error: any) {
    if (error?.statusCode) throw error
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to request password reset.'
    throw createError({ statusCode, statusMessage: message })
  }
})
