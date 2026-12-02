export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { id, token, provider, organization, requestId, sessionId } = body

  if (!id || !token || !provider) {
    throw createError({ statusCode: 400, statusMessage: 'Missing required IDP callback parameters' })
  }

  try {
    const intent = await retrieveIdentityProviderIntent(event, id, token) as any
    const { idpInformation, userId, addHumanUser, updateHumanUser } = intent

    if (!idpInformation) {
      throw createError({ statusCode: 400, statusMessage: 'IDP information missing from intent' })
    }

    const idp = await getIDPByID(event, idpInformation.idpId)
    if (!idp) {
      throw createError({ statusCode: 404, statusMessage: 'IDP not found' })
    }
    const options = idp.config?.options || {}

    // CASE 1: Explicit Linking
    // If sessionId is provided (user initiated linking from settings/profile)
    if (sessionId) {
      const sessionCookieStr = getCookie(event, 'butterlogin-session')
      if (!sessionCookieStr) {
        throw createError({ statusCode: 401, statusMessage: 'Session cookie missing for explicit linking' })
      }
      
      let sessionCookie
      try {
        sessionCookie = JSON.parse(decodeURIComponent(sessionCookieStr))
      } catch (err) {
        throw createError({ statusCode: 401, statusMessage: 'Invalid session cookie format' })
      }

      if (sessionCookie.sessionId !== sessionId) {
        throw createError({ statusCode: 403, statusMessage: 'Session ID mismatch' })
      }

      const sessionDetails = await getZitadelSession(event, sessionCookie.sessionId, sessionCookie.sessionToken) as any
      const verifiedUserId = sessionDetails.session?.factors?.user?.id

      if (!verifiedUserId) {
        throw createError({ statusCode: 401, statusMessage: 'Failed to verify session owner' })
      }

      if (userId && userId !== verifiedUserId) {
        throw createError({ statusCode: 400, statusMessage: 'This IDP account is already linked to a different user' })
      }

      if (!userId) {
        try {
          await addIDPLink(event, verifiedUserId, idpInformation.idpId, idpInformation.userId, idpInformation.userName)
        } catch (err: any) {
          throw createError({ statusCode: 500, statusMessage: err?.message || 'Failed to link IDP account' })
        }
      }
      
      return { redirect: 'session', sessionId: sessionCookie.sessionId, sessionToken: sessionCookie.sessionToken, session: sessionDetails.session }
    }

    // CASE 2: User exists and should sign in
    if (userId && !sessionId) {
      if (options.isAutoUpdate && updateHumanUser) {
        try {
          await updateHuman(event, {
            userId,
            profile: updateHumanUser.profile,
            email: updateHumanUser.email,
            phone: updateHumanUser.phone
          })
        } catch (err) {
          // Ignore auto-update failure
        }
      }
      
      const sessionResult = await createSession(event, null, userId, id, token) as any
      const sessionDetails = await getZitadelSession(event, sessionResult.sessionId, sessionResult.sessionToken) as any
      return { redirect: 'session', ...sessionResult, session: sessionDetails.session }
    }

    // CASE 3: Auto-linking
    if (options.autoLinking) {
      let foundUser = null
      const email = addHumanUser?.email?.email
      const emailVerified = addHumanUser?.email?.verification?.case === 'isVerified' && addHumanUser?.email?.verification?.value
      
      if (options.autoLinking === 1 && email && emailVerified) { // EMAIL = 1
        const searchResult = await searchUsers(event, email) as any
        foundUser = searchResult?.result?.[0] || null
      } else if (options.autoLinking === 2) { // USERNAME = 2
        const searchResult = await searchUsers(event, idpInformation.userName) as any
        foundUser = searchResult?.result?.[0] || null
      }

      if (foundUser) {
         try {
           await addIDPLink(event, foundUser.id || foundUser.userId, idpInformation.idpId, idpInformation.userId, idpInformation.userName)
           const sessionResult = await createSession(event, null, foundUser.id || foundUser.userId, id, token) as any
           const sessionDetails = await getZitadelSession(event, sessionResult.sessionId, sessionResult.sessionToken) as any
           return { redirect: 'session', ...sessionResult, session: sessionDetails.session }
         } catch (err: any) {
           throw createError({ statusCode: 500, statusMessage: err?.message || 'Failed to auto-link user' })
         }
      }
    }

    // CASE 4: Auto-creation
    if (options.isAutoCreation && addHumanUser) {
      // Check required profile fields
      if (!addHumanUser.profile?.givenName || !addHumanUser.profile?.familyName) {
        // Missing fields, must complete registration
        return { redirect: 'complete-registration', intentData: { idpInformation, addHumanUser } }
      }

      try {
        const payload: any = { ...addHumanUser }
        let orgToRegisterOn = organization
        if (!orgToRegisterOn) {
          orgToRegisterOn = await getDefaultOrg(event)
        }

        if (orgToRegisterOn) {
          payload.organization = { org: { case: 'orgId', value: orgToRegisterOn } }
        }
        
        const newUser = await addHuman(event, payload)
        const sessionResult = await createSession(event, null, newUser.userId, id, token) as any
        const sessionDetails = await getZitadelSession(event, sessionResult.sessionId, sessionResult.sessionToken) as any
        return { redirect: 'session', ...sessionResult, session: sessionDetails.session }
      } catch (err: any) {
        throw createError({ statusCode: 500, statusMessage: 'User creation failed: ' + err?.message })
      }
    }

    // CASE 5: Manual creation allowed
    if (options.isCreationAllowed && addHumanUser) {
      return { redirect: 'complete-registration', intentData: { idpInformation, addHumanUser } }
    }

    // CASE 6: No user found and creation not allowed
    return { redirect: 'account-not-found' }

  } catch (error: any) {
    const statusCode = error?.statusCode || error?.status || 500
    const message = error?.data?.message || error?.message || 'Failed to process IDP callback'
    throw createError({ statusCode, statusMessage: message })
  }
})
