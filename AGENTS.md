# ButterLogin: Custom Zitadel V2 Login UI

## Overview
ButterLogin is a custom Nuxt 4 application designed to replace the default Zitadel Login UI. It interacts with Zitadel's V2 API (via `@zitadel/client` and Connect-RPC) to authenticate users, handle Multi-Factor Authentication (TOTP), process passwordless/Passkey login flows, and support external Identity Providers (IDPs). `pnpm` is the preferred package manager.

The application uses a Service User Private Key JWT (or legacy PAT) to securely communicate with the Zitadel instance backend, acting as an intermediary between the user's browser and the Zitadel API.

## Directory Structure
- `/app/components/`: Reusable Vue UI components for authentication and account management (e.g., `LoginUsername.vue`, `LoginPassword.vue`, `LoginPasskey.vue`, `LoginTotp.vue`, `LoginMethodSelect.vue`, `LoginAccountPicker.vue`, `PasskeyManager.vue`, `LinkedAccountsManager.vue`).
- `/app/composables/`: Frontend logic and state management.
  - `useAuth.ts` / `useAuthFlow.ts`: Manage the overall authentication state machine across username, password, passkey, TOTP, and account-picker steps.
  - `useIdpFlow.ts`: Handles external identity provider (OAuth2/OIDC) flows.
  - `useSession.ts`: Manages active client sessions.
  - `useWebAuthn.ts`: Encapsulates the WebAuthn browser API for Passkey ceremonies (base64url ↔ buffer conversion).
- `/app/pages/`: Nuxt page routes, including `login.vue` (OIDC/SAML entry point), `signedin.vue`, `password/change.vue`, `logout/`, and `idp/[provider]/`.
- `/server/api/`: Backend Nuxt API routes acting as a secure proxy to Zitadel, preventing the browser from directly accessing Zitadel's APIs:
  - `session/`: Session creation, password/TOTP/passkey verification, IDP processing, finalization, and logout.
  - `idp/`: Active IDP discovery and IDP flow initiation.
  - `user/`: Passkey management and password change.
  - `logout/`: OIDC logout token processing.
- `/server/routes/`: Health/readiness endpoints (`healthy.get.ts`, `ready.get.ts`).
- `/server/utils/zitadel/`: Core Zitadel integration modules (`client.ts`, `session.ts`, `oidc.ts`, `idp.ts`, `user.ts`). `client.ts` handles signing the Private Key JWT for the Service User, caching access tokens, and creating authenticated Connect transports via `getZitadelClient`.

## Important Zitadel V2 Quirks & Implementation Details

When maintaining or extending this application, keep the following Zitadel V2 API behaviors in mind:

### 1. Retrieving `userId` during Session Creation
The `POST /v2/sessions` (CreateSession) API responds with `sessionId` and `sessionToken`, but it **does not** return the full session details (such as the `userId`). 
Because the `userId` is required to determine the user's configured authentication methods, the `create.post.ts` API immediately follows up the creation call with a `GET /v2/sessions/{sessionId}` call to fetch the full session metadata.

### 2. OIDC Callback and Policy Enforcement
Zitadel handles login policy enforcement (such as "MFA is required") during the OIDC `CreateCallback` phase (`POST /v2/oidc/auth_requests/{authRequestId}`). 
- You pass a `session` to this endpoint.
- Zitadel evaluates the session factors against the organization's login policy.
- If the session meets all criteria, Zitadel returns a success callback URL (e.g., to the console).
- If the session lacks a required factor (like MFA), Zitadel **does not throw a REST error**. Instead, it generates a failure callback URL containing the error in the query string (`error=interaction_required&error_description=mfa required (AUTHZ-Kl3p0)`).
- Therefore, the UI must proactively determine if a user has MFA configured (via `listAuthMethods`) and prompt them *before* finalizing the authentication.

### 3. WebAuthN (Passkey) Challenges
WebAuthN interactions have two significant quirks:
1. **Domain Binding:** When creating a Passkey Challenge (`PATCH /v2/sessions/{sessionId}` with `webAuthN`) or registering a passkey (`POST /v2/users/{userId}/passkeys`), the `domain` payload must perfectly match the Relying Party ID (RP ID). To prevent build-time serialization issues in Nuxt where the domain resolves to `localhost`, `passkey-challenge.post.ts` and `passkey-register.post.ts` dynamically pull the domain from `process.env.APP_DOMAIN` or the request's `Host` header.
2. **API Response Wrapper:** Zitadel's grpc-gateway wraps the `PublicKeyCredentialRequestOptions` response payload inside an extraneous `publicKey` object. The frontend `useWebAuthn.ts` must manually extract this object (`optionsData.publicKey || optionsData`) before passing the challenge buffers to the browser's `navigator.credentials.get()` API, otherwise the decoding will fail.

## Environment Variables
Mandatory:
- `APP_DOMAIN`: The Relying Party domain (e.g., `auth.example.com`).
- `ZITADEL_DOMAIN`: The URL of the Zitadel instance backend.
- `ZITADEL_SERVICE_USER_KEY_FILE`: Path to the private key file (JSON or PEM) for the Zitadel machine user.

Optional (see `.env.example` for full list):
- `ZITADEL_CLIENT_ID`: The client ID of the machine user (defaults to `login-client` or `clientId` in the JSON key file).
- `ZITADEL_LOGINCLIENT_KEYFILE`: Alternative env var name for `ZITADEL_SERVICE_USER_KEY_FILE` (used by Zitadel Helm chart).
- `ZITADEL_SERVICE_USER_TOKEN`: Legacy Personal Access Token (PAT) alternative when not using keypair auth.
- `ZITADEL_API_URL`, `ZITADEL_EXTERNALDOMAIN`, `AUDIENCE`, `CUSTOM_REQUEST_HEADERS`, `NEXT_PUBLIC_BASE_PATH`.

## Running and Building
- Local Development: `pnpm dev`
- Production Build: `pnpm build` (outputs to `.output/server/index.mjs`)

## References & Source Repositories
- **Zitadel Main Repository:**
  - **Login UI Reference Implementation:** [https://github.com/zitadel/zitadel/tree/main/apps/login](https://github.com/zitadel/zitadel/tree/main/apps/login)
  - **Custom Login UI Documentation:** [https://github.com/zitadel/zitadel/tree/main/apps/docs/content/guides/integrate/login-ui](https://github.com/zitadel/zitadel/tree/main/apps/docs/content/guides/integrate/login-ui)
- **Zitadel Helm Charts:**
  - **Deployment Configurations:** [https://github.com/zitadel/zitadel-charts/tree/main/charts/zitadel](https://github.com/zitadel/zitadel-charts/tree/main/charts/zitadel)
