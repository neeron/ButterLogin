export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { userId, passkeyId, publicKeyCredential, passkeyName } = body

  if (!userId || !passkeyId || !publicKeyCredential || !passkeyName) {
    throw createError({ statusCode: 400, statusMessage: 'Missing required parameters' })
  }

  try {
    const { verifyPasskeyRegistration } = await import('../../utils/zitadel/user')
    const result = await verifyPasskeyRegistration(event, userId, passkeyId, publicKeyCredential, passkeyName)
    return result
  } catch (error: any) {
    throw createError({ statusCode: error?.statusCode || 500, statusMessage: error?.message || 'Failed to verify passkey' })
  }
})
