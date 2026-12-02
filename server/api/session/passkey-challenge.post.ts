export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { sessionId, sessionToken, domain } = body

  if (!sessionId || !sessionToken) {
    throw createError({ statusCode: 400, statusMessage: 'Session ID and token are required' })
  }

  try {
    const appDomain = process.env.APP_DOMAIN || getHeader(event, 'host') || useRuntimeConfig().public.appDomain
    const result = await updateZitadelSession(event, sessionId, sessionToken, null, {
      webAuthN: {
        domain: appDomain,
        userVerificationRequirement: 1, // USER_VERIFICATION_REQUIREMENT_REQUIRED
      },
    })
    return result
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to get passkey challenge'
    throw createError({ statusCode, statusMessage: message })
  }
})
