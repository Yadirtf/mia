// interfaces/http/routes/knowledge.routes.js
// Rutas para gestionar la base de conocimiento del bot

import { authMiddleware } from '../middlewares/AuthMiddleware.js';
import { KnowledgeRepository } from '../../../infrastructure/database/repositories/KnowledgeRepository.js';
import { TrainKnowledgeBase } from '../../../domain/use-cases/TrainKnowledgeBase.js';
import { GeminiAdapter } from '../../../infrastructure/ai/GeminiAdapter.js';
import { DocumentParser } from '../../../infrastructure/parsers/DocumentParser.js';
import { knowledgeQueue } from '../../../infrastructure/queue/messageQueue.js';
import path from 'path';
import fs from 'fs/promises';
import { logger } from '../../../shared/logger/logger.js';

const knowledgeRepo = new KnowledgeRepository();

export async function knowledgeRoutes(fastify) {
  // Aplicar autenticación a todas las rutas
  fastify.addHook('preHandler', authMiddleware);

  // ─── GET /knowledge — Listar documentos del tenant ─────────
  fastify.get('/', async (request) => {
    const documents = await knowledgeRepo.findByTenant(request.tenantId);
    return { data: documents };
  });

  // ─── POST /knowledge/upload — Subir PDF o DOCX ─────────────
  fastify.post('/upload', async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ error: 'No se recibió ningún archivo' });
    }

    const allowedTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    if (!allowedTypes.includes(data.mimetype)) {
      return reply.status(400).send({ error: 'Solo se permiten archivos PDF o DOCX' });
    }

    // Guardar el archivo temporalmente
    const uploadDir = path.join(process.cwd(), 'uploads', request.tenantId);
    await fs.mkdir(uploadDir, { recursive: true });
    const fileName = `${Date.now()}-${data.filename}`;
    const filePath = path.join(uploadDir, fileName);

    const fileBuffer = await data.toBuffer();
    await fs.writeFile(filePath, fileBuffer);

    // Determinar el tipo de documento
    const docType = data.mimetype === 'application/pdf' ? 'PDF' : 'DOCX';

    // Crear registro en BD
    const document = await knowledgeRepo.create({
      tenantId: request.tenantId,
      name: data.filename,
      type: docType,
      filePath,
    });

    // Encolar para procesamiento asíncrono
    await knowledgeQueue.add('train_document', {
      tenantId: request.tenantId,
      documentId: document.id,
    });

    logger.info({ documentId: document.id, type: docType }, 'Documento encolado para entrenamiento');

    return reply.status(201).send({
      message: 'Documento recibido. El procesamiento comenzará en segundos.',
      document,
    });
  });

  // ─── POST /knowledge/text — Agregar texto o FAQ manual ─────
  fastify.post('/text', {
    schema: {
      body: {
        type: 'object',
        required: ['name', 'content', 'type'],
        properties: {
          name: { type: 'string' },
          content: { type: 'string', minLength: 10 },
          type: { type: 'string', enum: ['TEXT', 'FAQ'] },
        },
      },
    },
  }, async (request, reply) => {
    const { name, content, type } = request.body;

    const document = await knowledgeRepo.create({
      tenantId: request.tenantId,
      name,
      type,
      content,
    });

    await knowledgeQueue.add('train_document', {
      tenantId: request.tenantId,
      documentId: document.id,
    });

    return reply.status(201).send({ message: 'Información encolada para procesamiento', document });
  });

  // ─── POST /knowledge/url — Agregar URL para scraping ───────
  fastify.post('/url', {
    schema: {
      body: {
        type: 'object',
        required: ['name', 'sourceUrl'],
        properties: {
          name: { type: 'string' },
          sourceUrl: { type: 'string', format: 'uri' },
        },
      },
    },
  }, async (request, reply) => {
    const { name, sourceUrl } = request.body;

    const document = await knowledgeRepo.create({
      tenantId: request.tenantId,
      name,
      type: 'URL',
      sourceUrl,
    });

    await knowledgeQueue.add('train_document', {
      tenantId: request.tenantId,
      documentId: document.id,
    });

    return reply.status(201).send({ message: 'URL encolada para procesamiento', document });
  });

  // ─── DELETE /knowledge/:id — Eliminar documento ────────────
  fastify.delete('/:id', async (request, reply) => {
    const { id } = request.params;
    await knowledgeRepo.delete(id, request.tenantId);
    return { message: 'Documento eliminado correctamente' };
  });
}
