export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { userId, passkeyId } = body

  if (!userId || !passkeyId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing required parameters' })
  }

  try {
    const { removePasskey } = await import('../../utils/zitadel/user')
    const result = await removePasskey(event, userId, passkeyId)
    return result
  } catch (error: any) {
    throw createError({ statusCode: error?.statusCode || 500, statusMessage: error?.message || 'Failed to remove passkey' })
  }
})
