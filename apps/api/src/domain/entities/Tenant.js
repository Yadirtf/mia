// domain/entities/Tenant.js — Entidad de negocio: Tenant (Cliente de MIA)
// Esta entidad representa un negocio/empresa que usa la plataforma MIA

export class Tenant {
  constructor({
    id,
    name,
    slug,
    email,
    phone,
    industry,
    plan = 'starter',
    status = 'active',
    settings = {},
    whatsappConfig = null,
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.name = name;
    this.slug = slug;
    this.email = email;
    this.phone = phone;
    this.industry = industry;
    this.plan = plan;
    this.status = status;
    this.settings = settings;
    this.whatsappConfig = whatsappConfig;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  isActive() {
    return this.status === 'active';
  }

  hasWhatsAppConnected() {
    return (
      this.whatsappConfig !== null &&
      this.whatsappConfig.phoneNumberId !== null &&
      this.whatsappConfig.accessToken !== null
    );
  }

  canUseAI() {
    return this.isActive() && ['starter', 'pro', 'business', 'enterprise'].includes(this.plan);
  }

  getConversationLimit() {
    const limits = {
      starter: 500,
      pro: 3000,
      business: 10000,
      enterprise: Infinity,
    };
    return limits[this.plan] || 100;
  }

  getBotPersonality() {
    return {
      name: this.settings.botName || 'Asistente',
      tone: this.settings.botTone || 'professional',
      language: this.settings.language || 'es',
      greeting: this.settings.greeting || `¡Hola! Soy el asistente virtual de ${this.name}. ¿En qué puedo ayudarte?`,
      fallbackMessage: this.settings.fallbackMessage || 'No entendí tu consulta. ¿Puedo conectarte con un agente humano?',
      handoffKeywords: this.settings.handoffKeywords || ['humano', 'agente', 'persona', 'ayuda urgente'],
    };
  }
}
