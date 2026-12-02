export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { id, token, idpId, idpUserId, idpUserName, givenName, familyName, email, organization } = body

  if (!id || !token || !givenName || !familyName || !email || !idpId || !idpUserId) {
    throw createError({ statusCode: 400, statusMessage: 'Missing required registration parameters' })
  }

  try {
    const payload: any = {
      username: email,
      profile: {
        givenName,
        familyName
      },
      email: {
        email,
        verification: { case: 'isVerified', value: true }
      }
    }
    
    let orgToRegisterOn = organization
    if (!orgToRegisterOn) {
      orgToRegisterOn = await getDefaultOrg(event)
    }
    
    if (orgToRegisterOn) {
      payload.organization = { org: { case: 'orgId', value: orgToRegisterOn } }
    }
    
    // 1. Create the user
    const newUser = await addHuman(event, payload)
    
    // 2. Link the IDP
    await addIDPLink(event, newUser.userId, idpId, idpUserId, idpUserName || '')

    // 3. Create session with IDP intent
    const sessionResult = await createSession(event, null, newUser.userId, id, token) as any
    const sessionDetails = await getZitadelSession(event, sessionResult.sessionId, sessionResult.sessionToken) as any

    return { redirect: 'session', ...sessionResult, session: sessionDetails.session }
  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to complete registration'
    throw createError({ statusCode, statusMessage: message })
  }
})
