.PHONY: dev dev-api dev-dashboard infra up-dev up-prod down build logs db-push db-seed db-studio clean install

# ═══════════════════════════════════════════════
# MIA Platform — Comandos de Orquestación
# ═══════════════════════════════════════════════

# ─── Instalación ─────────────────────────────
install:
	cd apps/api && pnpm install
	cd apps/dashboard && pnpm install

# ─── Desarrollo Local ────────────────────────
# Levantar solo infraestructura (Postgres + Redis + ClickHouse)
infra:
	docker compose up -d postgres redis clickhouse

# Desarrollar API localmente (requiere: make infra)
dev-api:
	cd apps/api && pnpm run dev

# Desarrollar Dashboard localmente
dev-dashboard:
	cd apps/dashboard && pnpm run dev

# Desarrollar ambos en paralelo
dev:
	$(MAKE) -j2 dev-api dev-dashboard

# ─── Todo en Docker ──────────────────────────
# Desarrollo: contenedores con hot-reload
up-dev:
	docker compose -f docker-compose.yml -f docker-compose.dev.yml --profile app up --build

# Producción: contenedores optimizados
up-prod:
	docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile app up -d --build

# Apagar todo
down:
	docker compose --profile app down

# Build de imágenes
build:
	docker compose --profile app build

# Logs en tiempo real
logs:
	docker compose logs -f

# ─── Base de Datos ───────────────────────────
db-push:
	cd apps/api && pnpm run db:push

db-seed:
	cd apps/api && pnpm run db:seed

db-studio:
	cd apps/api && pnpm run db:studio

# ─── Limpieza ────────────────────────────────
clean:
	docker compose --profile app down -v
	cd apps/api && rm -rf node_modules
	cd apps/dashboard && rm -rf node_modules
