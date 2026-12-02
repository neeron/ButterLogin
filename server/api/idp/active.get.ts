export default defineEventHandler(async (event) => {
  try {
    const query = getQuery(event)
    const authRequestId = query.authRequest as string | undefined
    const organization = query.organization as string | undefined

    const result = await getActiveIdentityProviders(event, authRequestId, organization)
    return result
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to fetch active identity providers'
    throw createError({ statusCode, statusMessage: message })
  }
})
