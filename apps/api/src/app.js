// src/app.js — Configuración de Fastify y registro de plugins
import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import websocket from '@fastify/websocket';
import { logger } from './shared/logger/logger.js';

// Routes
import { webhookRoutes } from './interfaces/http/routes/webhook.routes.js';
import { authRoutes } from './interfaces/http/routes/auth.routes.js';
import { tenantRoutes } from './interfaces/http/routes/tenant.routes.js';
import { knowledgeRoutes } from './interfaces/http/routes/knowledge.routes.js';
import { conversationRoutes } from './interfaces/http/routes/conversation.routes.js';
import { analyticsRoutes } from './interfaces/http/routes/analytics.routes.js';
import { liveChatRoutes } from './interfaces/http/routes/livechat.routes.js';

// Infrastructure
import { prisma } from './infrastructure/database/prisma/client.js';
import { redisClient } from './infrastructure/database/redis/client.js';
import { closeClickHouse } from './infrastructure/analytics/ClickHouseAdapter.js';

export async function buildApp() {
  const app = Fastify({
    logger: false, // usamos pino directamente
    trustProxy: true,
  });

  // ─── Plugins de seguridad ──────────────────────────────
  await app.register(helmet, {
    contentSecurityPolicy: false, // desactivar para APIs
  });

  await app.register(cors, {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  await app.register(rateLimit, {
    max: Number(process.env.RATE_LIMIT_MAX) || 100,
    timeWindow: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
  });

  // ─── JWT ──────────────────────────────────────────────
  await app.register(jwt, {
    secret: process.env.JWT_SECRET,
  });

  // ─── Multipart (para subida de archivos) ──────────────
  await app.register(multipart, {
    limits: {
      fileSize: 10 * 1024 * 1024, // 10 MB máximo
    },
  });

  // ─── WebSocket (para Live Chat) ───────────────────────
  await app.register(websocket);

  // ─── Health Check ─────────────────────────────────────
  app.get('/health', async () => ({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'mia-api',
    version: '1.0.0',
  }));

  // ─── Rutas principales ────────────────────────────────
  const API_PREFIX = '/api/v1';

  app.register(webhookRoutes, { prefix: '/webhook' });           // Sin prefijo /api (Meta lo llama directo)
  app.register(authRoutes, { prefix: `${API_PREFIX}/auth` });
  app.register(tenantRoutes, { prefix: `${API_PREFIX}/tenants` });
  app.register(knowledgeRoutes, { prefix: `${API_PREFIX}/knowledge` });
  app.register(conversationRoutes, { prefix: `${API_PREFIX}/conversations` });
  app.register(analyticsRoutes, { prefix: `${API_PREFIX}/analytics` });
  app.register(liveChatRoutes, { prefix: `${API_PREFIX}/livechat` });

  // ─── Manejo global de errores ─────────────────────────
  app.setErrorHandler((error, request, reply) => {
    logger.error({ error, url: request.url }, 'Error no controlado');

    if (error.statusCode === 429) {
      return reply.status(429).send({
        error: 'Demasiadas solicitudes',
        message: 'Has superado el límite de peticiones. Intenta más tarde.',
      });
    }

    const statusCode = error.statusCode || 500;
    return reply.status(statusCode).send({
      error: statusCode >= 500 ? 'Error interno del servidor' : error.message,
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
    });
  });

  // ─── Cierre limpio ────────────────────────────────────
  app.addHook('onClose', async () => {
    await prisma.$disconnect();
    await redisClient.quit();
    await closeClickHouse();
    logger.info('Conexiones cerradas correctamente.');
  });

  return app;
}
