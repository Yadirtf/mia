// domain/ports/IMessageGateway.js
// Contrato que define cómo MIA envía/recibe mensajes de WhatsApp
// La infraestructura implementará este contrato (WhatsAppAdapter)

/**
 * @interface IMessageGateway
 * Abstracción del canal de mensajería.
 * Permite cambiar de WhatsApp a otro canal sin tocar la lógica de negocio.
 */
export class IMessageGateway {
  /**
   * Envía un mensaje de texto al usuario
   * @param {string} tenantId - ID del tenant
   * @param {string} recipientPhone - Número destino
   * @param {string} text - Texto a enviar
   * @returns {Promise<{messageId: string}>}
   */
  // eslint-disable-next-line no-unused-vars
  async sendTextMessage(tenantId, recipientPhone, text) {
    throw new Error('IMessageGateway.sendTextMessage() debe ser implementado');
  }

  /**
   * Envía un mensaje con botones interactivos
   * @param {string} tenantId
   * @param {string} recipientPhone
   * @param {string} bodyText
   * @param {Array<{id: string, title: string}>} buttons
   * @returns {Promise<{messageId: string}>}
   */
  // eslint-disable-next-line no-unused-vars
  async sendButtonMessage(tenantId, recipientPhone, bodyText, buttons) {
    throw new Error('IMessageGateway.sendButtonMessage() debe ser implementado');
  }

  /**
   * Marca un mensaje como leído
   * @param {string} tenantId
   * @param {string} messageId
   * @returns {Promise<void>}
   */
  // eslint-disable-next-line no-unused-vars
  async markAsRead(tenantId, messageId) {
    throw new Error('IMessageGateway.markAsRead() debe ser implementado');
  }

  /**
   * Envía un template aprobado por Meta (para mensajes fuera de ventana 24h)
   * @param {string} tenantId
   * @param {string} recipientPhone
   * @param {string} templateName
   * @param {string} languageCode
   * @param {Array} components
   * @returns {Promise<{messageId: string}>}
   */
  // eslint-disable-next-line no-unused-vars
  async sendTemplate(tenantId, recipientPhone, templateName, languageCode, components) {
    throw new Error('IMessageGateway.sendTemplate() debe ser implementado');
  }
}
