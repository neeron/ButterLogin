export interface SessionState {
  sessionId: string
  sessionToken: string
  userId?: string
  loginName?: string
  displayName?: string
  factors?: SessionFactors
}

export interface KnownSession {
  sessionId: string
  sessionToken: string
  loginName: string
  displayName: string
  avatarUrl?: string
}

export interface SessionFactors {
  user?: {
    verifiedAt: string
    id: string
    loginName: string
    displayName: string
  }
  password?: {
    verifiedAt: string
  }
  webAuthN?: {
    verifiedAt: string
    userVerified: boolean
  }
  totp?: {
    verifiedAt: string
  }
  intent?: {
    verifiedAt: string
  }
}

export type AuthStep = 'username' | 'password' | 'totp' | 'passkey' | 'method-select' | 'saml' | 'success' | 'account-picker'

export interface AuthMethod {
  type: string
  id?: string
  label: string
  icon: string
}

export interface AuthError {
  message: string
  code?: string
}
