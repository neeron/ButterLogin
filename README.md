# ButterLogin 🧈🔐

Beating Zitadel's recent AI slop with more AI ~~slop~~ driven development. Cannot promise that the rest of this README is accurate. Repo maintained at the time of writing with no future promises.

Used in a homelab regularly since July 2026. Should be fine for non-critical workloads.

## Features

- **Username/Password** — Standard boring ol' authentication
- **Passkeys (WebAuthn/FIDO2)** — For higher standards of living
- **TOTP** — Better than nothing
- **SAML** — Probably works most of the time
- **OIDC** — Higher probability of working because I use it more often
- **Premium UI** — Looks way better than Zitadel's login

## Prerequisites

- A self-hosted Zitadel instance
- A Service User (Machine User) configured with a keypair or a PAT (Personal Access Token).

## Setup

### 1. Configure Zitadel

1. Create a **Service User** in your Zitadel Console.
2. Grant the `IAM_LOGIN_CLIENT` role.
3. Generate a **Keypair** (recommended for Helm chart deployments) or a **Personal Access Token (PAT)**.
4. Note your instance domain (e.g., `https://your-instance.example.com`) and your Client ID.

### 2. Configure Environment

**For Helm Chart (Keypair/JWT) Deployment (Zitadel v10+):**

```env
ZITADEL_DOMAIN=https://your-instance.example.com
ZITADEL_CLIENT_ID=your-service-user-client-id
ZITADEL_SERVICE_USER_KEY_FILE=/path/to/mounted/tls.key
APP_DOMAIN=localhost
```

**For Legacy PAT Deployment:**

```env
ZITADEL_DOMAIN=https://your-instance.example.com
ZITADEL_SERVICE_USER_TOKEN=your-pat-token
APP_DOMAIN=localhost
```

### 3. Everything else

Better instructions coming later.

## Known Limitations

- See [todo.md](./todo.md) for unimplemented Zitadel login flows (registration, password reset, MFA enrollment, etc.).
- Many others (probably)

## Container Image

Prebuilt multi-arch (`linux/amd64`, `linux/arm64`) images are published to GitHub Container Registry at `ghcr.io/neeron/butterlogin`:

- `ghcr.io/neeron/butterlogin:latest` / `ghcr.io/neeron/butterlogin:<version>` — published from GitHub Releases (semver)
- `ghcr.io/neeron/butterlogin:main` — built from the `main` branch
- `ghcr.io/neeron/butterlogin:dev` — built from pull requests

```bash
podman pull ghcr.io/neeron/butterlogin:main
```

## Build

```bash
podman build --platform linux/amd64 -t ghcr.io/neeron/butterlogin:dev .
```

## License

Code in this repository is licensed under AGPLv3. See the [LICENSE](./LICENSE) file for details.
