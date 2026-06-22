# ══════════════════════════════════════════════════
# MIA API — Dockerfile Independiente
# Context: apps/api/
# ══════════════════════════════════════════════════

# ── Stage 1: Dependencias ─────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app

# Dependencias del sistema para compilar módulos nativos
RUN apk add --no-cache python3 make g++ openssl

RUN npm install -g pnpm

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# ── Stage 2: Build ────────────────────────────────
FROM deps AS build
COPY . .
RUN pnpm exec prisma generate

# ── Stage 3: Producción ──────────────────────────
FROM node:20-alpine AS production
WORKDIR /app

RUN apk add --no-cache openssl
RUN npm install -g pnpm

COPY --from=build /app ./
RUN pnpm prune --prod

EXPOSE 3001
USER node
CMD ["node", "src/main.js"]

# ── Stage 4: Desarrollo ──────────────────────────
FROM build AS development
EXPOSE 3001
CMD ["pnpm", "run", "dev"]
