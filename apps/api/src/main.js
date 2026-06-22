// src/main.js — Punto de entrada de la aplicación MIA API
import dotenv from 'dotenv';
import { existsSync } from 'fs';
import { resolve } from 'path';

// Cargar variables de entorno:
// 1. Intenta .env local (servicio independiente / repo separado)
// 2. Si no existe, busca .env en la raíz del monorepo
// 3. En Docker, las env vars se inyectan directamente (no necesita .env)
const localEnv = resolve(process.cwd(), '.env');
const rootEnv = resolve(process.cwd(), '../../.env');

if (existsSync(localEnv)) {
  dotenv.config({ path: localEnv });
} else if (existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
}

import { buildApp } from './app.js';
import { logger } from './shared/logger/logger.js';
import { startMessageWorker, startKnowledgeWorker } from './infrastructure/queue/messageQueue.js';

const PORT = process.env.API_PORT || 3001;
const HOST = process.env.API_HOST || '0.0.0.0';

async function start() {
  const app = await buildApp();

  try {
    // Iniciar workers en segundo plano
    startMessageWorker();
    startKnowledgeWorker();

    await app.listen({ port: Number(PORT), host: HOST });
    logger.info(`🚀 MIA API corriendo en http://${HOST}:${PORT}`);
    logger.info(`📚 Entorno: ${process.env.NODE_ENV || 'development'}`);
  } catch (err) {
    logger.error(err, 'Error al iniciar el servidor');
    process.exit(1);
  }
}

start();
