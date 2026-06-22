// infrastructure/database/redis/client.js
// Cliente Redis para sesiones y BullMQ

import { Redis } from 'ioredis';
import { logger } from '../../../shared/logger/logger.js';

export const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD,
  maxRetriesPerRequest: null, // Requerido por BullMQ
  enableReadyCheck: false,
  lazyConnect: true,
});

redisClient.on('connect', () => {
  logger.info('✅ Redis conectado');
});

redisClient.on('error', (err) => {
  logger.error({ err }, '❌ Error de Redis');
});

/**
 * Helper para guardar el estado de una conversación en Redis
 * TTL: 2 horas (ventana extendida de WhatsApp)
 */
export async function setConversationSession(conversationId, data, ttlSeconds = 7200) {
  await redisClient.setex(
    `conversation:${conversationId}`,
    ttlSeconds,
    JSON.stringify(data)
  );
}

export async function getConversationSession(conversationId) {
  const data = await redisClient.get(`conversation:${conversationId}`);
  return data ? JSON.parse(data) : null;
}

export async function deleteConversationSession(conversationId) {
  await redisClient.del(`conversation:${conversationId}`);
}
