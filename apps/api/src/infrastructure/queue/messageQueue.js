// infrastructure/queue/messageQueue.js
// Cola de procesamiento de mensajes con BullMQ
// Esto asegura que los mensajes se procesen de forma robusta y asíncrona

import { Queue, Worker } from 'bullmq';
import { redisClient } from '../database/redis/client.js';
import { WhatsAppAdapter } from '../whatsapp/WhatsAppAdapter.js';
import { GeminiAdapter } from '../ai/GeminiAdapter.js';
import { ProcessIncomingMessage } from '../../domain/use-cases/ProcessIncomingMessage.js';
import { TrainKnowledgeBase } from '../../domain/use-cases/TrainKnowledgeBase.js';
import { DocumentParser } from '../parsers/DocumentParser.js';
import { ConversationRepository } from '../database/repositories/ConversationRepository.js';
import { TenantRepository } from '../database/repositories/TenantRepository.js';
import { KnowledgeRepository } from '../database/repositories/KnowledgeRepository.js';
import { logger } from '../../shared/logger/logger.js';
import EventEmitter from 'events';

// Crear emitter global para eventos en tiempo real (WebSocket)
export const globalEventEmitter = new EventEmitter();
globalEventEmitter.setMaxListeners(100);

const queueOptions = {
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: Number(process.env.REDIS_PORT) || 6379,
    password: process.env.REDIS_PASSWORD,
  },
};

// Cola de procesamiento de mensajes entrantes
export const messageQueue = new Queue('whatsapp_messages', queueOptions);

// Cola de procesamiento de documentos (entrenamiento RAG)
export const knowledgeQueue = new Queue('knowledge_training', queueOptions);

// ─── Worker de procesamiento de mensajes ─────────────────────
export function startMessageWorker() {
  const tenantRepo = new TenantRepository();
  const conversationRepo = new ConversationRepository();
  const knowledgeRepo = new KnowledgeRepository();
  const messageGateway = new WhatsAppAdapter({ tenantRepository: tenantRepo });
  const aiService = new GeminiAdapter();

  const processMessageUseCase = new ProcessIncomingMessage({
    messageGateway,
    aiService,
    conversationRepository: conversationRepo,
    tenantRepository: tenantRepo,
    knowledgeRepository: knowledgeRepo,
    eventEmitter: globalEventEmitter,
  });

  const worker = new Worker(
    'whatsapp_messages',
    async (job) => {
      logger.info({ jobId: job.id, data: job.data }, '⚙️ Procesando mensaje de la cola');
      await processMessageUseCase.execute(job.data);
    },
    {
      ...queueOptions,
      concurrency: 5, // Procesar 5 mensajes simultáneamente
    }
  );

  worker.on('completed', (job) => {
    logger.info({ jobId: job.id }, '✅ Mensaje procesado exitosamente');
  });

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, '❌ Error procesando mensaje');
  });

  logger.info('🚀 Worker de mensajes iniciado');
  return worker;
}

// ─── Worker de procesamiento de Base de Conocimiento ─────────
export function startKnowledgeWorker() {
  const knowledgeRepo = new KnowledgeRepository();
  const aiService = new GeminiAdapter();
  const documentParser = new DocumentParser();

  const trainKnowledgeBaseUseCase = new TrainKnowledgeBase({
    knowledgeRepository: knowledgeRepo,
    aiService,
    documentParser,
  });

  const worker = new Worker(
    'knowledge_training',
    async (job) => {
      logger.info({ jobId: job.id, data: job.data }, '🧠 Procesando documento RAG');
      if (job.name === 'train_document') {
        await trainKnowledgeBaseUseCase.execute({
          tenantId: job.data.tenantId,
          documentId: job.data.documentId,
        });
      }
    },
    {
      ...queueOptions,
      concurrency: 2, // Tareas RAG son pesadas, limitar concurrencia
    }
  );

  worker.on('completed', (job) => {
    logger.info({ jobId: job.id }, '✅ Documento procesado y vectorizado');
  });

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err: err.message }, '❌ Error procesando documento RAG');
  });

  logger.info('🚀 Worker de Knowledge (RAG) iniciado');
  return worker;
}
