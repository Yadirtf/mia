// domain/use-cases/ProcessIncomingMessage.js
// ═══════════════════════════════════════════════════════════════
// CASO DE USO CENTRAL: Procesar un mensaje entrante de WhatsApp
// Este es el corazón de MIA: recibe un mensaje, lo procesa con IA
// y genera una respuesta inteligente.
// ═══════════════════════════════════════════════════════════════

import { ConversationStatus } from '../entities/Conversation.js';
import { MessageRole, MessageType } from '../entities/Message.js';
import { logger } from '../../shared/logger/logger.js';
import { trackEvent } from '../../infrastructure/analytics/ClickHouseAdapter.js';

export class ProcessIncomingMessage {
  /**
   * @param {Object} deps - Dependencias inyectadas
   * @param {import('../ports/IMessageGateway').IMessageGateway} deps.messageGateway
   * @param {import('../ports/IAIService').IAIService} deps.aiService
   * @param {Object} deps.conversationRepository
   * @param {Object} deps.tenantRepository
   * @param {Object} deps.knowledgeRepository
   * @param {Object} deps.eventEmitter - Para emitir eventos (live chat, analytics)
   */
  constructor({ messageGateway, aiService, conversationRepository, tenantRepository, knowledgeRepository, eventEmitter }) {
    this.messageGateway = messageGateway;
    this.aiService = aiService;
    this.conversationRepository = conversationRepository;
    this.tenantRepository = tenantRepository;
    this.knowledgeRepository = knowledgeRepository;
    this.eventEmitter = eventEmitter;
  }

  /**
   * Ejecuta el caso de uso
   * @param {Object} input
   * @param {string} input.tenantId - ID del negocio
   * @param {string} input.contactPhone - Número del cliente
   * @param {string} input.contactName - Nombre del cliente (si disponible)
   * @param {string} input.messageText - Texto del mensaje
   * @param {string} input.whatsappMessageId - ID del mensaje en Meta
   * @param {string} input.messageType - Tipo de mensaje (text, image, audio...)
   */
  async execute({ tenantId, contactPhone, contactName, messageText, whatsappMessageId, messageType = 'text' }) {
    const startTime = Date.now();
    logger.info({ tenantId, contactPhone }, 'Procesando mensaje entrante');

    // ── PASO 1: Cargar configuración del tenant ────────────────
    const tenant = await this.tenantRepository.findById(tenantId);
    if (!tenant || !tenant.isActive()) {
      logger.warn({ tenantId }, 'Tenant no encontrado o inactivo');
      return;
    }

    // ── PASO 2: Obtener o crear conversación ──────────────────
    let conversation = await this.conversationRepository.findActiveByContact(tenantId, contactPhone);

    if (!conversation) {
      conversation = await this.conversationRepository.create({
        tenantId,
        contactPhone,
        contactName,
        status: ConversationStatus.ACTIVE,
      });
      logger.info({ conversationId: conversation.id }, 'Nueva conversación creada');
    }

    // ── PASO 3: Guardar el mensaje del usuario ─────────────────
    const userMessage = await this.conversationRepository.addMessage({
      conversationId: conversation.id,
      tenantId,
      whatsappMessageId,
      role: MessageRole.USER,
      type: messageType,
      content: messageText,
    });

    // Tracking analítico
    trackEvent({
      tenantId,
      eventName: 'message_received',
      eventCategory: 'conversation',
      conversationId: conversation.id,
      userPhone: contactPhone,
    });

    // Marcar como leído en WhatsApp
    await this.messageGateway.markAsRead(tenantId, whatsappMessageId);

    // ── PASO 4: Emitir evento para el panel de live chat ───────
    this.eventEmitter?.emit('new_message', {
      tenantId,
      conversationId: conversation.id,
      message: userMessage,
    });

    // ── PASO 5: Si el agente humano tiene el control, no responder automáticamente
    if (conversation.isWithAgent()) {
      logger.info({ conversationId: conversation.id }, 'Conversación con agente humano, bot en silencio');
      return;
    }

    // ── PASO 6: Verificar si se debe activar handoff ───────────
    const personality = tenant.getBotPersonality();
    const needsHandoff = userMessage.requiresHumanAttention(personality.handoffKeywords);

    if (needsHandoff) {
      return await this._triggerHandoff(tenant, conversation, userMessage, personality);
    }

    // ── PASO 7: Buscar contexto relevante en la Base de Conocimiento (RAG) ──
    let knowledgeContext = [];
    try {
      const embedding = await this.aiService.generateEmbedding(messageText);
      knowledgeContext = await this.knowledgeRepository.searchSimilar(tenantId, embedding, 5);
      logger.info({ chunks: knowledgeContext.length }, 'Contexto RAG encontrado');
    } catch (err) {
      logger.warn({ err }, 'No se pudo buscar en base de conocimiento, usando solo LLM');
    }

    // ── PASO 8: Construir prompt del sistema con personalidad del bot ──
    const systemPrompt = this._buildSystemPrompt(tenant, personality, knowledgeContext);

    // ── PASO 9: Generar respuesta con IA ──────────────────────
    const history = await this.conversationRepository.getRecentMessages(conversation.id, 10);
    const formattedHistory = history.map(msg => ({
      role: msg.role === MessageRole.USER ? 'user' : 'model',
      content: msg.content,
    }));

    const aiResponse = await this.aiService.generateResponse({
      userMessage: messageText,
      conversationHistory: formattedHistory,
      systemPrompt,
      knowledgeContext,
    });

    logger.info({ tokensUsed: aiResponse.tokensUsed }, 'Respuesta IA generada');

    // ── PASO 10: Guardar respuesta del bot ────────────────────
    const botMessage = await this.conversationRepository.addMessage({
      conversationId: conversation.id,
      tenantId,
      role: MessageRole.ASSISTANT,
      type: MessageType.TEXT,
      content: aiResponse.text,
      metadata: {
        sources: aiResponse.sources,
        tokensUsed: aiResponse.tokensUsed,
      },
    });

    // ── PASO 11: Enviar respuesta a WhatsApp ──────────────────
    await this.messageGateway.sendTextMessage(tenantId, contactPhone, aiResponse.text);

    // ── PASO 12: Emitir respuesta al panel de live chat ───────
    this.eventEmitter?.emit('bot_response', {
      tenantId,
      conversationId: conversation.id,
      message: botMessage,
    });

    // ── PASO 13: Registrar analytics ─────────────────────────
    const responseTimeMs = Date.now() - startTime;
    
    this.eventEmitter?.emit('analytics_update', {
      tenantId,
      event: 'message_processed',
      data: {
        conversationId: conversation.id,
        tokensUsed: aiResponse.tokensUsed,
        hadKnowledgeContext: knowledgeContext.length > 0,
      },
    });

    trackEvent({
      tenantId,
      eventName: 'message_sent',
      eventCategory: 'conversation',
      conversationId: conversation.id,
      userPhone: contactPhone,
      data: {
        tokensUsed: aiResponse.tokensUsed,
        hadKnowledgeContext: knowledgeContext.length > 0,
      },
      responseTimeMs,
    });

    logger.info({ conversationId: conversation.id }, '✅ Mensaje procesado correctamente');
  }

  /**
   * Activa el handoff a agente humano
   */
  async _triggerHandoff(tenant, conversation, userMessage, personality) {
    logger.info({ conversationId: conversation.id }, '🤝 Iniciando handoff a humano');

    // Actualizar estado de la conversación
    conversation.triggerHandoff('user_request');
    await this.conversationRepository.update(conversation.id, {
      status: ConversationStatus.HANDOFF,
      metadata: conversation.metadata,
    });

    trackEvent({
      tenantId: tenant.id,
      eventName: 'handoff_triggered',
      eventCategory: 'system',
      conversationId: conversation.id,
      userPhone: conversation.contactPhone,
    });

    // Generar resumen de la conversación para el agente
    const recentMessages = await this.conversationRepository.getRecentMessages(conversation.id, 20);
    let summary = '';
    try {
      summary = await this.aiService.summarizeConversation(recentMessages);
    } catch (err) {
      logger.warn('No se pudo generar resumen para handoff');
    }

    // Notificar a los agentes disponibles
    this.eventEmitter?.emit('handoff_requested', {
      tenantId: tenant.id,
      conversationId: conversation.id,
      contactPhone: conversation.contactPhone,
      contactName: conversation.contactName,
      summary,
      urgencyLevel: 'normal',
    });

    // Responder al cliente que será atendido
    const handoffMessage = personality.handoffMessage ||
      '¡Entendido! En un momento un agente de nuestro equipo te atenderá. Por favor, espera. 😊';

    await this.messageGateway.sendTextMessage(tenant.id, conversation.contactPhone, handoffMessage);
  }

  /**
   * Construye el prompt del sistema con contexto del negocio y RAG
   */
  _buildSystemPrompt(tenant, personality, knowledgeContext) {
    const contextSection = knowledgeContext.length > 0
      ? `\n\n## INFORMACIÓN DEL NEGOCIO (usa esto para responder):
${knowledgeContext.map((ctx, i) => `[${i + 1}] ${ctx.content}`).join('\n\n')}`
      : '';

    return `Eres ${personality.name}, el asistente virtual de "${tenant.name}".

## TU PERSONALIDAD:
- Tono: ${personality.tone === 'professional' ? 'Profesional y amigable' : personality.tone}
- Idioma: ${personality.language === 'es' ? 'Español' : personality.language}
- Eres conciso, claro y siempre útil

## INSTRUCCIONES IMPORTANTES:
1. Responde SOLO con información que tengas en el contexto del negocio
2. Si no sabes algo, dilo honestamente: "No tengo esa información, pero puedo conectarte con nuestro equipo"
3. NO inventes información sobre precios, horarios o políticas
4. Mantén respuestas cortas para WhatsApp (máximo 3 párrafos)
5. Usa emojis con moderación para hacer las respuestas más amigables
6. Si el usuario quiere hablar con una persona, ofrece el handoff${contextSection}`;
  }
}
