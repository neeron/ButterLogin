export default defineEventHandler(async (event) => {
  try {
    const query = getQuery(event)
    const authRequestId = (query.authRequest || query.requestId) as string | undefined
    const organization = (query.organization || query.orgId) as string | undefined

    const settings = await getPasswordComplexitySettings(event, authRequestId, organization)
    return { settings }
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to fetch password complexity settings'
    throw createError({ statusCode, statusMessage: message })
  }
})
