export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const userId = query.userId as string

  if (!userId) {
    throw createError({ statusCode: 400, statusMessage: 'User ID is required' })
  }

  try {
    const { listPasskeys } = await import('../../utils/zitadel/user')
    const result = await listPasskeys(event, userId)
    return result
  } catch (error: any) {
    throw createError({ statusCode: error?.statusCode || 500, statusMessage: error?.message || 'Failed to list passkeys' })
  }
})
