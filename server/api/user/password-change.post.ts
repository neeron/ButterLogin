import { changePassword } from '../../utils/zitadel/user'
import { readBody } from 'h3'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { userId, currentPassword, newPassword } = body
  
  if (!userId || !currentPassword || !newPassword) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Missing required fields'
    })
  }
  
  try {
    const res = await changePassword(event, userId, currentPassword, newPassword)
    return { success: true, ...res }
  } catch (err: any) {
    throw createError({
      statusCode: err.statusCode || 500,
      statusMessage: err.message
    })
  }
})
