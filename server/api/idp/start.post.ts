export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { idpId, successUrl, failureUrl } = body

  if (!idpId || !successUrl || !failureUrl) {
    throw createError({ statusCode: 400, statusMessage: 'idpId, successUrl, and failureUrl are required' })
  }

  try {
    const result = await startIdentityProviderIntent(event, idpId, successUrl, failureUrl)
    return result
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to start identity provider intent'
    throw createError({ statusCode, statusMessage: message })
  }
})
