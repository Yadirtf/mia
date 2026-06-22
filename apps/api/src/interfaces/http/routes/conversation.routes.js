// interfaces/http/routes/conversation.routes.js
import { authMiddleware } from '../middlewares/AuthMiddleware.js';
import { ConversationRepository } from '../../../infrastructure/database/repositories/ConversationRepository.js';
import { WhatsAppAdapter } from '../../../infrastructure/whatsapp/WhatsAppAdapter.js';
import { TenantRepository } from '../../../infrastructure/database/repositories/TenantRepository.js';
import { MessageRole } from '../../../domain/entities/Message.js';
import { trackEvent } from '../../../infrastructure/analytics/ClickHouseAdapter.js';

const conversationRepo = new ConversationRepository();
const tenantRepo = new TenantRepository();

export async function conversationRoutes(fastify) {
  fastify.addHook('preHandler', authMiddleware);

  // GET /conversations — Lista paginada con filtros
  fastify.get('/', async (request) => {
    const { status, page = 1, limit = 20 } = request.query;
    return await conversationRepo.findByTenant(request.tenantId, { status, page: Number(page), limit: Number(limit) });
  });

  // GET /conversations/:id — Detalle con mensajes
  fastify.get('/:id', async (request, reply) => {
    const conversation = await conversationRepo.findById(request.params.id);
    if (!conversation || conversation.tenantId !== request.tenantId) {
      return reply.status(404).send({ error: 'Conversación no encontrada' });
    }
    return { data: conversation };
  });

  // POST /conversations/:id/assign — Asignar agente humano (handoff)
  fastify.post('/:id/assign', async (request, reply) => {
    const { id } = request.params;
    const agentId = request.currentUser.id;

    const conversation = await conversationRepo.findById(id);
    if (!conversation || conversation.tenantId !== request.tenantId) {
      return reply.status(404).send({ error: 'Conversación no encontrada' });
    }

    conversation.assignToAgent(agentId);
    await conversationRepo.update(id, {
      status: conversation.status,
      assignedAgentId: agentId,
      metadata: conversation.metadata,
    });

    return { message: 'Conversación asignada a ti', conversationId: id };
  });

  // POST /conversations/:id/return-to-bot — Devolver control al bot
  fastify.post('/:id/return-to-bot', async (request, reply) => {
    const { id } = request.params;
    const conversation = await conversationRepo.findById(id);
    if (!conversation || conversation.tenantId !== request.tenantId) {
      return reply.status(404).send({ error: 'Conversación no encontrada' });
    }

    conversation.returnToBot();
    await conversationRepo.update(id, {
      status: conversation.status,
      assignedAgentId: null,
      metadata: conversation.metadata,
    });

    return { message: 'Bot ha retomado el control de la conversación' };
  });

  // POST /conversations/:id/resolve — Cerrar conversación
  fastify.post('/:id/resolve', async (request, reply) => {
    const { id } = request.params;
    
    const conversation = await conversationRepo.findById(id);
    if (!conversation || conversation.tenantId !== request.tenantId) {
      return reply.status(404).send({ error: 'Conversación no encontrada' });
    }

    await conversationRepo.update(id, {
      status: 'RESOLVED',
      resolvedAt: new Date(),
    });

    trackEvent({
      tenantId: request.tenantId,
      eventName: 'conversation_resolved',
      eventCategory: 'conversation',
      conversationId: id,
      userPhone: conversation.contactPhone,
    });

    return { message: 'Conversación marcada como resuelta' };
  });

  // POST /conversations/:id/messages — Enviar mensaje como agente
  fastify.post('/:id/messages', {
    schema: {
      body: {
        type: 'object',
        required: ['text'],
        properties: { text: { type: 'string', minLength: 1 } },
      },
    },
  }, async (request, reply) => {
    const { id } = request.params;
    const { text } = request.body;

    const conversation = await conversationRepo.findById(id);
    if (!conversation || conversation.tenantId !== request.tenantId) {
      return reply.status(404).send({ error: 'Conversación no encontrada' });
    }

    // Guardar mensaje del agente
    await conversationRepo.addMessage({
      conversationId: id,
      tenantId: request.tenantId,
      role: MessageRole.AGENT,
      type: 'text',
      content: text,
      metadata: { agentId: request.currentUser.id, agentName: request.currentUser.name },
    });

    // Enviar a WhatsApp
    const messageGateway = new WhatsAppAdapter({ tenantRepository: tenantRepo });
    await messageGateway.sendTextMessage(request.tenantId, conversation.contactPhone, text);

    trackEvent({
      tenantId: request.tenantId,
      eventName: 'message_sent',
      eventCategory: 'conversation',
      conversationId: id,
      userPhone: conversation.contactPhone,
      agentId: request.currentUser.id,
      data: { isAgent: true },
    });

    return { message: 'Mensaje enviado' };
  });
}
