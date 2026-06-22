// infrastructure/whatsapp/WhatsAppAdapter.js
// Implementación concreta del IMessageGateway para WhatsApp Cloud API de Meta

import axios from 'axios';
import CryptoJS from 'crypto-js';
import { IMessageGateway } from '../../domain/ports/IMessageGateway.js';
import { logger } from '../../shared/logger/logger.js';

const WA_API_VERSION = process.env.WHATSAPP_API_VERSION || 'v20.0';
const WA_BASE_URL = process.env.WHATSAPP_BASE_URL || 'https://graph.facebook.com';

export class WhatsAppAdapter extends IMessageGateway {
  constructor({ tenantRepository }) {
    super();
    this.tenantRepository = tenantRepository;
  }

  /**
   * Obtiene las credenciales de WhatsApp del tenant
   * Las credenciales están encriptadas en la BD
   */
  async _getCredentials(tenantId) {
    const config = await this.tenantRepository.getWhatsAppConfig(tenantId);
    if (!config) {
      throw new Error(`Tenant ${tenantId} no tiene WhatsApp configurado`);
    }

    // Desencriptar el access token
    const decryptedToken = CryptoJS.AES.decrypt(
      config.accessToken,
      process.env.ENCRYPTION_KEY
    ).toString(CryptoJS.enc.Utf8);

    return {
      phoneNumberId: config.phoneNumberId,
      accessToken: decryptedToken,
    };
  }

  /**
   * Envía un mensaje de texto
   */
  async sendTextMessage(tenantId, recipientPhone, text) {
    const { phoneNumberId, accessToken } = await this._getCredentials(tenantId);

    try {
      const response = await axios.post(
        `${WA_BASE_URL}/${WA_API_VERSION}/${phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: recipientPhone,
          type: 'text',
          text: { body: text },
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      logger.info({ to: recipientPhone, messageId: response.data.messages?.[0]?.id }, 'Mensaje enviado a WhatsApp');
      return { messageId: response.data.messages?.[0]?.id };

    } catch (error) {
      logger.error({ error: error.response?.data || error.message, to: recipientPhone }, 'Error enviando mensaje a WhatsApp');
      throw new Error(`Error WhatsApp API: ${error.response?.data?.error?.message || error.message}`);
    }
  }

  /**
   * Envía un mensaje con botones interactivos
   */
  async sendButtonMessage(tenantId, recipientPhone, bodyText, buttons) {
    const { phoneNumberId, accessToken } = await this._getCredentials(tenantId);

    const whatsappButtons = buttons.slice(0, 3).map(btn => ({ // Máximo 3 botones en WhatsApp
      type: 'reply',
      reply: { id: btn.id, title: btn.title.substring(0, 20) }, // Máximo 20 chars por botón
    }));

    try {
      const response = await axios.post(
        `${WA_BASE_URL}/${WA_API_VERSION}/${phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          to: recipientPhone,
          type: 'interactive',
          interactive: {
            type: 'button',
            body: { text: bodyText },
            action: { buttons: whatsappButtons },
          },
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return { messageId: response.data.messages?.[0]?.id };

    } catch (error) {
      logger.error({ error: error.response?.data }, 'Error enviando botones');
      throw error;
    }
  }

  /**
   * Marca un mensaje como leído
   */
  async markAsRead(tenantId, messageId) {
    try {
      const { phoneNumberId, accessToken } = await this._getCredentials(tenantId);

      await axios.post(
        `${WA_BASE_URL}/${WA_API_VERSION}/${phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          status: 'read',
          message_id: messageId,
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );
    } catch (error) {
      // No lanzar error aquí, es una operación no crítica
      logger.warn({ messageId }, 'No se pudo marcar mensaje como leído');
    }
  }

  /**
   * Envía un template de WhatsApp (para mensajes fuera de la ventana 24h)
   */
  async sendTemplate(tenantId, recipientPhone, templateName, languageCode = 'es', components = []) {
    const { phoneNumberId, accessToken } = await this._getCredentials(tenantId);

    try {
      const response = await axios.post(
        `${WA_BASE_URL}/${WA_API_VERSION}/${phoneNumberId}/messages`,
        {
          messaging_product: 'whatsapp',
          to: recipientPhone,
          type: 'template',
          template: {
            name: templateName,
            language: { code: languageCode },
            components,
          },
        },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return { messageId: response.data.messages?.[0]?.id };

    } catch (error) {
      logger.error({ error: error.response?.data }, 'Error enviando template');
      throw error;
    }
  }
}
