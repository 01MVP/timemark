# ========================================
# Multi-stage build for timemark Next.js standalone deployment
# ========================================

FROM node:22-slim AS base
WORKDIR /app

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

RUN corepack enable && corepack prepare pnpm@9.12.3 --activate

# ========================================
# Pruner stage (keep only timemark + deps)
# ========================================
FROM base AS pruner
WORKDIR /app

COPY . .
RUN pnpm dlx turbo@2.5.0 prune --scope=timemark --docker

# ========================================
# Builder stage
# ========================================
FROM base AS builder
WORKDIR /app

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y openssl && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Copy pruned manifests and lockfile
COPY --from=pruner /app/out/json/ ./
COPY --from=pruner /app/out/pnpm-lock.yaml ./pnpm-lock.yaml
# Prisma schemas needed before postinstall
COPY --from=pruner /app/out/full/apps/timemark/prisma ./apps/timemark/prisma

RUN pnpm install --frozen-lockfile

# Copy pruned source
COPY --from=pruner /app/out/full/ ./

# Build-time environment variables
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_S3_ENDPOINT

ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
ENV NEXT_PUBLIC_S3_ENDPOINT=${NEXT_PUBLIC_S3_ENDPOINT}

RUN : "${NEXT_PUBLIC_SITE_URL:?NEXT_PUBLIC_SITE_URL is required}" \
 && : "${NEXT_PUBLIC_S3_ENDPOINT:?NEXT_PUBLIC_S3_ENDPOINT is required}"

# Generate timemark Prisma client and build
RUN --mount=type=cache,target=/app/apps/timemark/.next/cache \
    NODE_OPTIONS="--max-old-space-size=4096" \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production \
    BETTER_AUTH_SECRET="build-placeholder-secret-replaced-at-runtime" \
    DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder" \
    pnpm --filter timemark run build

# ========================================
# Runner stage
# ========================================
FROM node:22-slim AS runner
WORKDIR /app

ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_S3_ENDPOINT

ENV NODE_ENV=production \
    PORT=3001 \
    HOSTNAME="0.0.0.0" \
    TZ=Asia/Shanghai \
    NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL} \
    NEXT_PUBLIC_S3_ENDPOINT=${NEXT_PUBLIC_S3_ENDPOINT}

RUN apt-get update && \
    DEBIAN_FRONTEND=noninteractive apt-get install -y openssl wget tzdata && \
    ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && \
    echo $TZ > /etc/timezone && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

RUN groupadd --system --gid 88 nodejs && \
    useradd --system --uid 88 --gid nodejs nextjs

COPY --from=builder /app/apps/timemark/public ./apps/timemark/public
COPY --from=builder --chown=nextjs:nodejs /app/apps/timemark/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/timemark/.next/static ./apps/timemark/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/apps/timemark/prisma ./apps/timemark/prisma

USER nextjs

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=3s --start-period=40s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:3001/ || exit 1

CMD ["node", "apps/timemark/server.js"]
