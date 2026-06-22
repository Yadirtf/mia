// domain/entities/Message.js — Entidad: Mensaje de conversación

export const MessageRole = {
  USER: 'user',       // Mensaje del cliente en WhatsApp
  ASSISTANT: 'assistant', // Respuesta del bot IA
  AGENT: 'agent',    // Mensaje de un agente humano
  SYSTEM: 'system',  // Mensaje interno del sistema
};

export const MessageType = {
  TEXT: 'text',
  IMAGE: 'image',
  AUDIO: 'audio',
  VIDEO: 'video',
  DOCUMENT: 'document',
  LOCATION: 'location',
  BUTTON: 'button',
  LIST: 'list',
  TEMPLATE: 'template',
};

export class Message {
  constructor({
    id,
    conversationId,
    tenantId,
    whatsappMessageId,
    role,
    type = MessageType.TEXT,
    content,
    mediaUrl = null,
    metadata = {},
    sentiment = null,
    tokensUsed = 0,
    deliveryStatus = 'pending',
    createdAt,
  }) {
    this.id = id;
    this.conversationId = conversationId;
    this.tenantId = tenantId;
    this.whatsappMessageId = whatsappMessageId;
    this.role = role;
    this.type = type;
    this.content = content;
    this.mediaUrl = mediaUrl;
    this.metadata = metadata;
    this.sentiment = sentiment;
    this.tokensUsed = tokensUsed;
    this.deliveryStatus = deliveryStatus;
    this.createdAt = createdAt;
  }

  isFromUser() {
    return this.role === MessageRole.USER;
  }

  isFromBot() {
    return this.role === MessageRole.ASSISTANT;
  }

  isTextMessage() {
    return this.type === MessageType.TEXT;
  }

  /**
   * Analiza si el mensaje contiene señales de urgencia o frustración
   * para detectar cuándo activar el handoff a humano
   */
  requiresHumanAttention(handoffKeywords = []) {
    if (!this.isFromUser() || !this.isTextMessage()) return false;

    const defaultKeywords = ['hablar con humano', 'agente', 'persona real', 'no me ayudas', 'urgente'];
    const allKeywords = [...new Set([...defaultKeywords, ...handoffKeywords])];
    const lowerContent = this.content.toLowerCase();

    return allKeywords.some(keyword => lowerContent.includes(keyword.toLowerCase()));
  }

  toFormattedString() {
    const roleLabel = {
      [MessageRole.USER]: '👤 Cliente',
      [MessageRole.ASSISTANT]: '🤖 Bot',
      [MessageRole.AGENT]: '👨‍💼 Agente',
    }[this.role] || 'Sistema';

    return `[${roleLabel}]: ${this.content}`;
  }
}
