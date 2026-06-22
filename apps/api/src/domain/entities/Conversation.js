// domain/entities/Conversation.js — Entidad: Conversación en WhatsApp

export const ConversationStatus = {
  ACTIVE: 'active',           // Bot respondiendo activamente
  HANDOFF: 'handoff',         // Esperando agente humano
  WITH_AGENT: 'with_agent',   // Agente humano tomó control
  RESOLVED: 'resolved',       // Conversación resuelta
  ABANDONED: 'abandoned',     // Sin respuesta del usuario
};

export class Conversation {
  constructor({
    id,
    tenantId,
    contactPhone,
    contactName = null,
    status = ConversationStatus.ACTIVE,
    assignedAgentId = null,
    context = {},      // Historial resumido para el LLM
    metadata = {},     // Datos extra (nombre, empresa del contacto, etc.)
    lastMessageAt,
    resolvedAt = null,
    createdAt,
    updatedAt,
    messages = [],
  }) {
    this.id = id;
    this.tenantId = tenantId;
    this.contactPhone = contactPhone;
    this.contactName = contactName;
    this.status = status;
    this.assignedAgentId = assignedAgentId;
    this.context = context;
    this.metadata = metadata;
    this.lastMessageAt = lastMessageAt;
    this.resolvedAt = resolvedAt;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.messages = messages;
  }

  isActive() {
    return this.status === ConversationStatus.ACTIVE;
  }

  isWithAgent() {
    return this.status === ConversationStatus.WITH_AGENT;
  }

  isHandoff() {
    return this.status === ConversationStatus.HANDOFF;
  }

  /**
   * Verifica si la ventana de servicio de 24h de WhatsApp está activa
   * (mensajes gratuitos dentro de este período)
   */
  isWithin24hWindow() {
    if (!this.lastMessageAt) return false;
    const hoursDiff = (Date.now() - new Date(this.lastMessageAt).getTime()) / (1000 * 60 * 60);
    return hoursDiff < 24;
  }

  /**
   * Activa el handoff a humano
   */
  triggerHandoff(reason = 'user_request') {
    this.status = ConversationStatus.HANDOFF;
    this.metadata.handoffReason = reason;
    this.metadata.handoffAt = new Date().toISOString();
    return this;
  }

  /**
   * Un agente toma el control
   */
  assignToAgent(agentId) {
    this.status = ConversationStatus.WITH_AGENT;
    this.assignedAgentId = agentId;
    this.metadata.agentAssignedAt = new Date().toISOString();
    return this;
  }

  /**
   * Devuelve el control al bot
   */
  returnToBot() {
    this.status = ConversationStatus.ACTIVE;
    this.assignedAgentId = null;
    this.metadata.returnedToBotAt = new Date().toISOString();
    return this;
  }

  /**
   * Resuelve la conversación
   */
  resolve() {
    this.status = ConversationStatus.RESOLVED;
    this.resolvedAt = new Date();
    return this;
  }

  /**
   * Construye el historial de mensajes formateado para el LLM
   * Limita a los últimos N mensajes para no exceder el contexto
   */
  getFormattedHistory(maxMessages = 10) {
    const recentMessages = this.messages.slice(-maxMessages);
    return recentMessages.map(msg => ({
      role: msg.role === 'user' ? 'user' : 'model',
      parts: [{ text: msg.content }],
    }));
  }
}
