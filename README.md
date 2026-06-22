# 🤖 MIA — Motor de Inteligencia Artificial para Atención al Cliente

> **Plataforma SaaS Multi-Tenant de Chatbot para WhatsApp con IA Generativa**

MIA permite a negocios y empresas desplegar un asistente virtual inteligente en WhatsApp, entrenado con su propia información, en menos de 10 minutos y sin conocimientos técnicos.

---

## ✨ Características Principales

- 🧠 **Motor RAG** — El bot consulta documentos propios del negocio antes de responder (cero alucinaciones)
- ⚡ **Bot en 10 minutos** — Wizard de onboarding guiado paso a paso
- 🤝 **Handoff inteligente** — Transfiere a agente humano con resumen automático de la conversación
- 📊 **Analytics (ClickHouse)** — Dashboard con métricas en tiempo real desde un motor OLAP dedicado
- 🔌 **Multi-tenant** — Cada cliente tiene su propia base de conocimiento aislada
- 🔒 **Seguro** — WhatsApp Cloud API oficial, tokens encriptados, firma HMAC-SHA256

---

## 🏗️ Arquitectura

### Servicios Independientes

Cada servicio es **autocontenido** y puede ser extraído a su propio repositorio Git:

```
Proyecto_mia/
├── apps/
│   ├── api/                      # Servicio Backend (independiente)
│   │   ├── Dockerfile            # Multi-stage: deps → build → production/development
│   │   ├── .dockerignore
│   │   ├── .env.example          # Variables específicas del API
│   │   ├── package.json
│   │   ├── pnpm-lock.yaml        # Lockfile propio
│   │   ├── prisma/
│   │   │   └── schema.prisma     # Esquema BD multi-tenant + pgvector
│   │   └── src/
│   │       ├── domain/           # Entidades + Casos de Uso + Puertos
│   │       ├── infrastructure/   # Adaptadores (WhatsApp, Gemini, Prisma, Redis, ClickHouse)
│   │       ├── interfaces/       # Controllers HTTP + WebSocket
│   │       └── shared/           # Logger, errores, utilidades
│   └── dashboard/                # Servicio Frontend (independiente)
│       ├── Dockerfile            # Multi-stage: deps → build → nginx/development
│       ├── .dockerignore
│       ├── .env.example          # Variables VITE_*
│       ├── nginx.conf            # Config producción (SPA + reverse proxy)
│       ├── package.json
│       ├── pnpm-lock.yaml        # Lockfile propio
│       └── src/
│           ├── pages/            # Dashboard, Login, Conversaciones, Conocimiento, Settings
│           ├── layouts/          # Dashboard y Auth layouts
│           ├── store/            # Zustand (estado global)
│           └── services/         # Cliente axios
├── infra/                        # Infraestructura centralizada
│   ├── clickhouse/
│   │   └── init/                 # Esquema de analytics + vistas materializadas
│   └── postgres/
│       └── init.sql              # Extensiones pgvector, uuid-ossp, pg_trgm
├── docker-compose.yml            # Orquestación base (profiles: infra / app)
├── docker-compose.dev.yml        # Overrides desarrollo (puertos abiertos, hot-reload)
├── docker-compose.prod.yml       # Overrides producción (límites de recursos)
├── Makefile                      # Comandos de conveniencia (Linux/Mac/CI)
├── .env                          # Variables de entorno (única fuente de verdad)
└── .env.example                  # Template
```

### Bases de Datos (3 motores especializados)

| Motor | Propósito | Datos |
|-------|-----------|-------|
| **PostgreSQL 16 + pgvector** | Transaccional (OLTP) | Tenants, usuarios, conversaciones, mensajes, documentos RAG, vectores |
| **Redis 7** | Velocidad (In-Memory) | Sesiones de conversación, estado del bot, colas BullMQ |
| **ClickHouse** | Analíticas (OLAP) | Eventos de UI, tiempos de respuesta, mensajes/día, métricas de rendimiento |

---

## 🚀 Inicio Rápido (Guía Paso a Paso)

### Prerequisitos
- [Node.js 20+](https://nodejs.org/)
- [pnpm 8+](https://pnpm.io/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) instalado y ejecutándose.
- Cuenta de [Google AI Studio](https://aistudio.google.com/) para tu Gemini API Key.

---

### 1. Variables de entorno (¡Paso Crítico!)
El proyecto requiere un archivo `.env` configurado. Dado que la base de datos (Prisma) corre dentro de la carpeta `apps/api`, necesitas asegurarte de que exista el archivo en ambos lugares:

Copia el archivo de ejemplo tanto a la raíz como a la carpeta del API:
```bash
cp .env.example .env
cp .env.example apps/api/.env
```
*(Abre el archivo `.env` en la raíz de tu proyecto y configura `GEMINI_API_KEY`, `WHATSAPP_TOKEN`, etc. Puedes usar las bases de datos locales por defecto sin cambiar nada).*

### 2. Instalar dependencias
Desde la raíz del proyecto, instala todas las dependencias. Gracias a la configuración de "workspaces", un solo comando instalará todo para el backend y el frontend, y generará el cliente de base de datos automáticamente:
```bash
pnpm install
```
*(Nota: Si recibes una advertencia sobre `[ERR_PNPM_IGNORED_BUILDS]`, simplemente ejecuta `pnpm approve-builds` y selecciona todas las opciones presionando la letra `a` y luego `Enter` para permitir que Prisma se autoconfigure).*

### 3. Levantar infraestructura (Bases de datos)
Levanta los contenedores de Postgres, Redis y ClickHouse en segundo plano usando Docker:
```bash
pnpm run docker:infra
```
*(Puedes verificar en Docker Desktop que los 3 contenedores estén "Running")*.

### 4. Sincronizar base de datos
Crea las tablas en PostgreSQL. Este comando leerá el `DATABASE_URL` del archivo `apps/api/.env` que creaste en el paso 1:
```bash
pnpm run db:push
```
*(Opcional: Si deseas cargar datos de prueba, ejecuta `pnpm run db:seed`)*.

### 5. Iniciar la plataforma
Levanta tanto el servidor API (Backend) como el Dashboard (Frontend) al mismo tiempo:
```bash
pnpm run dev
```
### Alternativa: Todo en Docker (desarrollo)
```bash
pnpm run docker:dev
```

### Producción en Docker
```bash
pnpm run docker:prod
```

- **API:** http://localhost:3001
- **Dashboard:** http://localhost:5173 (dev) / http://localhost (prod/nginx)
- **Health Check:** http://localhost:3001/health
- **ClickHouse:** http://localhost:8123 (solo en dev)

---

## 📱 Configurar WhatsApp

1. Crea una app en [Meta for Developers](https://developers.facebook.com/)
2. Agrega el producto **WhatsApp Business**
3. Configura el Webhook URL: `https://tu-dominio.com/webhook/whatsapp`
4. Usa el `WHATSAPP_VERIFY_TOKEN` de tu `.env` como token de verificación
5. Copia el **Phone Number ID**, **WABA ID** y **Access Token** al panel de MIA

---

## 🛠️ Stack Tecnológico

| Capa | Tecnología |
|------|------------|
| **Backend** | Node.js 20 + Fastify 4 |
| **ORM** | Prisma 5 |
| **Base de Datos** | PostgreSQL 16 + pgvector |
| **Caché/Colas** | Redis 7 + BullMQ |
| **Analytics** | ClickHouse (OLAP) |
| **IA Principal** | Google Gemini 2.0 Flash |
| **Embeddings/RAG** | text-embedding-004 + pgvector |
| **Frontend** | React 18 + Vite + TailwindCSS |
| **Estado** | Zustand |
| **Gráficas** | Recharts |
| **WebSocket** | Socket.io |
| **Contenedores** | Docker + Docker Compose |

---

## 📦 Separación a Repos Independientes

Cada servicio está diseñado para ser extraído trivialmente:

```bash
# Extraer API a su propio repo
cp -r apps/api/ ../mia-api/
cd ../mia-api && git init

# Extraer Dashboard a su propio repo
cp -r apps/dashboard/ ../mia-dashboard/
cd ../mia-dashboard && git init
```

Cada servicio contiene su propio `Dockerfile`, `package.json`, lockfile y `.env.example`.

---

## 🗓️ Roadmap

- **Fase 1 (MVP):** Webhook WhatsApp + Bot IA + Panel básico ✅
- **Fase 2:** RAG completo + Onboarding self-service + Analytics (ClickHouse) ✅
- **Fase 3:** Constructor de flujos visual + Integraciones CRM + Multi-canal

---

## 📄 Licencia

Propietario — Todos los derechos reservados.
