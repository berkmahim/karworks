# syntax=docker/dockerfile:1.7
# ─────────────────────────────────────────────────────────────────────────────
# Karworks backend (NestJS + Prisma). Multi-stage:
#   deps    — full install (incl. dev deps) for the compiler
#   build   — nest build → dist/
#   runner  — production-only node_modules + dist, non-root, healthchecked
#
# Base is Debian slim (NOT alpine): the Prisma engines in this repo target
# glibc/openssl; musl would need extra binaryTargets in schema.prisma.
# The same image runs in BOTH test and prod — behaviour differs only by the
# env vars injected at run time (build once, promote many).
# ─────────────────────────────────────────────────────────────────────────────

FROM node:22-slim AS deps
WORKDIR /app
# OpenSSL is required by the Prisma engine at generate AND run time.
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
# postinstall runs `prisma generate`, so the client exists for the build.
RUN npm ci

FROM deps AS build
COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY prisma ./prisma
# Production-only deps; postinstall regenerates the Prisma client against
# this stage's node_modules so engine binaries match the final image.
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
# Local-file uploads land here when STORAGE_LOCAL_ROOT=/app/uploads; the
# deploy compose mounts a volume over it. Owned by the runtime user.
RUN mkdir -p /app/uploads && chown -R node:node /app
USER node
EXPOSE 3000
# Liveness only — readiness (DB/Redis) is the orchestrator's /health/ready.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main"]
