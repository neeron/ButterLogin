// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  app: {
    baseURL: process.env.NEXT_PUBLIC_BASE_PATH || '/',
    head: {
      title: 'ButterLogin — Secure Authentication',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content: 'A premium custom login UI powered by Zitadel. Supports username/password, passkeys, SAML, and TOTP authentication.',
        },
      ],
      link: [
        {
          rel: 'stylesheet',
          media: 'screen',
          href: 'https://fontlibrary.org/face/nimbus-sans-l',
          type: 'text/css',
        },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: 'anonymous' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&display=swap',
        }
      ],
    },
  },

  css: ['@/assets/css/main.css'],

  runtimeConfig: {
    // Server-only (never exposed to client)
    zitadelDomain: process.env.ZITADEL_DOMAIN || '',
    zitadelServiceUserToken: process.env.ZITADEL_SERVICE_USER_TOKEN || '',
    zitadelServiceUserKeyFile: process.env.ZITADEL_SERVICE_USER_KEY_FILE || process.env.ZITADEL_LOGINCLIENT_KEYFILE || '',

    // Public (exposed to client)
    public: {
      appDomain: process.env.APP_DOMAIN || 'localhost',
      zitadelDomain: process.env.ZITADEL_DOMAIN || '',
    },
  },
})
