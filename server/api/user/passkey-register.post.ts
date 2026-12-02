export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { userId } = body

  if (!userId) {
    throw createError({ statusCode: 400, statusMessage: 'User ID is required' })
  }

  try {
    const { registerPasskey } = await import('../../utils/zitadel/user')
    const appDomain = process.env.APP_DOMAIN || getHeader(event, 'host') || useRuntimeConfig().public.appDomain
    const result = await registerPasskey(event, userId, appDomain)
    return result
  } catch (error: any) {
    throw createError({ statusCode: error?.statusCode || 500, statusMessage: error?.message || 'Failed to register passkey' })
  }
})
