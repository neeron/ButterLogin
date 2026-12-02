export function useAuth() {
  const sessionUtils = useSession()
  const idpUtils = useIdpFlow()
  const authUtils = useAuthFlow()

  return {
    ...sessionUtils,
    ...idpUtils,
    ...authUtils,
  }
}
