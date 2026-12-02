export function useWebAuthn() {
  const isSupported = ref(false)

  onMounted(() => {
    isSupported.value = !!(navigator.credentials && window.PublicKeyCredential)
  })

  // Convert base64url to ArrayBuffer
  function base64urlToBuffer(base64url: string): ArrayBuffer {
    const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/')
    const pad = base64.length % 4
    const padded = pad ? base64 + '===='.slice(pad) : base64
    const binary = atob(padded)
    const buffer = new ArrayBuffer(binary.length)
    const bytes = new Uint8Array(buffer)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return buffer
  }

  // Convert ArrayBuffer to base64url
  function bufferToBase64url(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer)
    let binary = ''
    for (const byte of bytes) {
      binary += String.fromCharCode(byte)
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  }

  // Perform WebAuthn authentication (get assertion)
  async function authenticate(optionsData: any): Promise<any> {
    if (!isSupported.value) {
      throw new Error('WebAuthn is not supported in this browser')
    }

    // Zitadel returns the options wrapped in a "publicKey" object
    const pkOptions = optionsData.publicKey || optionsData

    // Parse the options from Zitadel
    const options: PublicKeyCredentialRequestOptions = {
      ...pkOptions,
      challenge: base64urlToBuffer(pkOptions.challenge),
      allowCredentials: pkOptions.allowCredentials?.map((cred: any) => ({
        ...cred,
        id: base64urlToBuffer(cred.id),
      })),
    }

    const credential = await navigator.credentials.get({
      publicKey: options,
    }) as PublicKeyCredential

    if (!credential) {
      throw new Error('No credential returned')
    }

    const response = credential.response as AuthenticatorAssertionResponse

    // Convert to format Zitadel expects
    return {
      type: credential.type,
      id: credential.id,
      rawId: bufferToBase64url(credential.rawId),
      response: {
        clientDataJSON: bufferToBase64url(response.clientDataJSON),
        authenticatorData: bufferToBase64url(response.authenticatorData),
        signature: bufferToBase64url(response.signature),
        userHandle: response.userHandle ? bufferToBase64url(response.userHandle) : undefined,
      },
    }
  }

  // Perform WebAuthn registration
  async function register(optionsData: any): Promise<any> {
    if (!isSupported.value) {
      throw new Error('WebAuthn is not supported in this browser')
    }

    // Zitadel returns the options wrapped in a "publicKey" object
    const pkOptions = optionsData.publicKey || optionsData

    // Parse the options from Zitadel
    const options: PublicKeyCredentialCreationOptions = {
      ...pkOptions,
      challenge: base64urlToBuffer(pkOptions.challenge),
      user: {
        ...pkOptions.user,
        id: base64urlToBuffer(pkOptions.user.id),
      },
      excludeCredentials: pkOptions.excludeCredentials?.map((cred: any) => ({
        ...cred,
        id: base64urlToBuffer(cred.id),
      })),
    }

    const credential = await navigator.credentials.create({
      publicKey: options,
    }) as PublicKeyCredential

    if (!credential) {
      throw new Error('No credential created')
    }

    const response = credential.response as AuthenticatorAttestationResponse

    return {
      type: credential.type,
      id: credential.id,
      rawId: bufferToBase64url(credential.rawId),
      response: {
        clientDataJSON: bufferToBase64url(response.clientDataJSON),
        attestationObject: bufferToBase64url(response.attestationObject),
      },
    }
  }

  return {
    isSupported,
    authenticate,
    register,
  }
}
