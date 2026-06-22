# ══════════════════════════════════════════════════
# MIA Dashboard — Dockerfile Independiente
# Context: apps/dashboard/
# ══════════════════════════════════════════════════

# ── Stage 1: Dependencias ─────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app

RUN npm install -g pnpm

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# ── Stage 2: Build ────────────────────────────────
FROM deps AS build
COPY . .
RUN pnpm run build

# ── Stage 3: Producción (nginx) ──────────────────
FROM nginx:alpine AS production
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

# ── Stage 4: Desarrollo ──────────────────────────
FROM deps AS development
COPY . .
EXPOSE 5173
CMD ["pnpm", "run", "dev", "--host"]
