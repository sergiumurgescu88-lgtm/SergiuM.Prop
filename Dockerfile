# syntax=docker/dockerfile:1.7

FROM node:20-alpine AS base
WORKDIR /app
ENV NODE_ENV=production

# 1. Install all dependencies for build
FROM base AS deps
ENV NODE_ENV=development
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* bun.lock* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install --no-audit --no-fund; fi

# 2. Build Vite frontend & bundle Express/WebSocket server
FROM base AS builder
ENV NODE_ENV=production
ARG VITE_APP_ENV=production
ENV VITE_APP_ENV=$VITE_APP_ENV

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build \
  && npx esbuild server.ts --bundle --platform=node --format=esm --packages=external --outfile=dist-server/server.mjs

# 3. Install production-only dependencies for minimal image footprint
FROM base AS prod-deps
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev --no-audit --no-fund; fi

# 4. Minimal hardened production runtime image
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN apk add --no-cache wget postgresql-client \
  && addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 aurumdesk

COPY --from=prod-deps --chown=aurumdesk:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=aurumdesk:nodejs /app/package.json ./package.json
COPY --from=builder --chown=aurumdesk:nodejs /app/dist ./dist
COPY --from=builder --chown=aurumdesk:nodejs /app/dist-server ./dist-server
COPY --from=builder --chown=aurumdesk:nodejs /app/public ./public
COPY --from=builder --chown=aurumdesk:nodejs /app/prisma ./prisma

USER aurumdesk
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/v1/security/status || exit 1

CMD ["node", "dist-server/server.mjs"]
