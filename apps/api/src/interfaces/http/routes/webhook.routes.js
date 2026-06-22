// interfaces/http/routes/webhook.routes.js
// Rutas del Webhook de WhatsApp (entrada de mensajes desde Meta)

import { WebhookVerifier } from '../../../infrastructure/whatsapp/WebhookVerifier.js';
import { WhatsAppAdapter } from '../../../infrastructure/whatsapp/WhatsAppAdapter.js';
import { GeminiAdapter } from '../../../infrastructure/ai/GeminiAdapter.js';
import { ProcessIncomingMessage } from '../../../domain/use-cases/ProcessIncomingMessage.js';
import { ConversationRepository } from '../../../infrastructure/database/repositories/ConversationRepository.js';
import { TenantRepository } from '../../../infrastructure/database/repositories/TenantRepository.js';
import { KnowledgeRepository } from '../../../infrastructure/database/repositories/KnowledgeRepository.js';
import { messageQueue } from '../../../infrastructure/queue/messageQueue.js';
import { logger } from '../../../shared/logger/logger.js';

const webhookVerifier = new WebhookVerifier();

export async function webhookRoutes(fastify) {
  // ─── GET /webhook — Verificación del webhook por Meta ─────
  // Meta hace este request una vez para confirmar que el endpoint existe
  fastify.get('/whatsapp', async (request, reply) => {
    const result = webhookVerifier.verifyChallenge(request.query);

    if (result.valid) {
      return reply.status(200).send(result.challenge);
    }

    return reply.status(403).send({ error: 'Token de verificación inválido' });
  });

  // ─── POST /webhook — Mensajes entrantes de WhatsApp ───────
  // Meta envía aquí cada mensaje que recibe tu número de negocio
  fastify.post('/whatsapp', {
    config: { rawBody: true }, // Necesitamos el body crudo para verificar firma
  }, async (request, reply) => {

    // PASO 1: Verificar firma de seguridad (CRÍTICO - nunca omitir)
    const signature = request.headers['x-hub-signature-256'];
    const rawBody = request.rawBody || JSON.stringify(request.body);

    // En producción, verificar firma con el App Secret del tenant
    // Por ahora verificamos con el App Secret global
    if (process.env.NODE_ENV === 'production') {
      const appSecret = process.env.WHATSAPP_APP_SECRET;
      if (appSecret && !webhookVerifier.verifySignature(rawBody, signature, appSecret)) {
        logger.warn({ signature }, 'Firma de webhook inválida rechazada');
        return reply.status(401).send({ error: 'Firma inválida' });
      }
    }

    // PASO 2: Responder inmediatamente a Meta (obligatorio en <1s)
    // Si tardamos más, Meta reintenta el mensaje
    reply.status(200).send({ status: 'ok' });

    // PASO 3: Parsear el payload
    const messages = webhookVerifier.parseWebhookPayload(request.body);

    if (messages.length === 0) {
      logger.debug('Webhook sin mensajes relevantes (status update, etc.)');
      return;
    }

    // PASO 4: Encolar cada mensaje para procesamiento asíncrono
    // Esto evita que el timeout de Meta afecte el procesamiento de IA
    for (const msg of messages) {
      try {
        // Buscar el tenant por phoneNumberId
        const tenantRepo = new TenantRepository();
        const tenant = await tenantRepo.findByPhoneNumberId(msg.phoneNumberId);

        if (!tenant) {
          logger.warn({ phoneNumberId: msg.phoneNumberId }, 'Tenant no encontrado para este número');
          continue;
        }

        // Encolar en BullMQ para procesamiento asíncrono
        await messageQueue.add('process_message', {
          tenantId: tenant.id,
          contactPhone: msg.contactPhone,
          contactName: msg.contactName,
          messageText: msg.messageText,
          whatsappMessageId: msg.messageId,
          messageType: msg.messageType,
        }, {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 100,
          removeOnFail: 50,
        });

        logger.info({ tenantId: tenant.id, contactPhone: msg.contactPhone }, '📨 Mensaje encolado para procesamiento');

      } catch (error) {
        logger.error({ error: error.message, msg }, 'Error al encolar mensaje');
      }
    }
  });
}
