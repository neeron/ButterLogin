# Stage 1: Build
FROM --platform=$BUILDPLATFORM node:22-alpine AS builder

WORKDIR /app

# Enable corepack for pnpm
RUN corepack enable pnpm

# Install dependencies
COPY package.json pnpm-lock.yaml ./
RUN echo "only-built-dependencies=[]" > .npmrc && \
    pnpm config set ignore-scripts true && \
    pnpm install --frozen-lockfile --ignore-scripts

# Build the Nuxt application
COPY . .
RUN pnpm run build

# Stage 2: Runner
FROM node:22-alpine

WORKDIR /app

# Copy the built output from Nitro
COPY --from=builder --chown=node:node /app/.output ./

# Set the port for the Nuxt Nitro server
ENV PORT=3000
ENV NODE_ENV=production

USER node

EXPOSE 3000

CMD ["sh", "-c", "NUXT_APP_BASE_URL=${NEXT_PUBLIC_BASE_PATH:-/} node server/index.mjs"]
