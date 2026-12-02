export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const userId = query.userId as string

  if (!userId) {
    throw createError({ statusCode: 400, statusMessage: 'User ID is required' })
  }

  try {
    const result = await listAuthMethods(event, userId)
    return result
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to list auth methods'
    throw createError({ statusCode, statusMessage: message })
  }
})
