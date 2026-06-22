// infrastructure/whatsapp/WebhookVerifier.js
// Verifica la autenticidad de los webhooks que llegan desde Meta

import crypto from 'crypto';
import { logger } from '../../shared/logger/logger.js';

export class WebhookVerifier {
  /**
   * Verifica el challenge de Meta para registrar el webhook
   * Meta hace un GET a tu URL con estos parámetros para verificar que el servidor existe
   *
   * @param {Object} query - Query params del request
   * @param {string} query['hub.mode'] - Debe ser 'subscribe'
   * @param {string} query['hub.verify_token'] - Token que tú configuraste en Meta
   * @param {string} query['hub.challenge'] - Número que debes devolver
   * @returns {{ valid: boolean, challenge?: string }}
   */
  verifyChallenge(query) {
    const mode = query['hub.mode'];
    const token = query['hub.verify_token'];
    const challenge = query['hub.challenge'];

    if (mode === 'subscribe' && token === process.env.WHATSAPP_VERIFY_TOKEN) {
      logger.info('✅ Webhook de WhatsApp verificado correctamente');
      return { valid: true, challenge };
    }

    logger.warn({ mode, token }, '❌ Token de verificación de webhook incorrecto');
    return { valid: false };
  }

  /**
   * Verifica la firma HMAC-SHA256 de cada mensaje entrante de Meta
   * CRÍTICO: Sin esto, cualquiera podría enviarte mensajes falsos
   *
   * @param {string} rawBody - Body crudo del request (antes de parsear)
   * @param {string} signature - Header 'x-hub-signature-256' del request
   * @param {string} appSecret - Tu App Secret de Meta Developers
   * @returns {boolean}
   */
  verifySignature(rawBody, signature, appSecret) {
    if (!signature || !signature.startsWith('sha256=')) {
      logger.warn('Firma de webhook ausente o con formato incorrecto');
      return false;
    }

    const expectedSignature = 'sha256=' + crypto
      .createHmac('sha256', appSecret)
      .update(rawBody)
      .digest('hex');

    // Comparación segura contra timing attacks
    try {
      return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );
    } catch {
      return false;
    }
  }

  /**
   * Parsea el payload del webhook de Meta y extrae los mensajes relevantes
   * El formato de Meta puede ser complejo, esto lo normaliza
   *
   * @param {Object} body - Body del webhook de Meta
   * @returns {Array<{tenantPhoneNumberId, contactPhone, contactName, messageId, messageText, messageType, timestamp}>}
   */
  parseWebhookPayload(body) {
    const messages = [];

    if (body.object !== 'whatsapp_business_account') return messages;

    for (const entry of body.entry || []) {
      for (const change of entry.changes || []) {
        if (change.field !== 'messages') continue;

        const value = change.value;
        const phoneNumberId = value.metadata?.phone_number_id;
        const contacts = value.contacts || [];
        const incomingMessages = value.messages || [];

        for (const msg of incomingMessages) {
          // Encontrar datos del contacto
          const contact = contacts.find(c => c.wa_id === msg.from);

          let messageText = '';
          let messageType = msg.type;

          // Extraer texto según el tipo de mensaje
          switch (msg.type) {
            case 'text':
              messageText = msg.text?.body || '';
              break;
            case 'button':
              messageText = msg.button?.text || '';
              messageType = 'button';
              break;
            case 'interactive':
              if (msg.interactive?.type === 'button_reply') {
                messageText = msg.interactive.button_reply?.title || '';
                messageType = 'button';
              } else if (msg.interactive?.type === 'list_reply') {
                messageText = msg.interactive.list_reply?.title || '';
                messageType = 'list';
              }
              break;
            case 'audio':
            case 'image':
            case 'video':
            case 'document':
              messageText = `[Archivo ${msg.type} recibido]`;
              break;
            default:
              messageText = '[Tipo de mensaje no soportado]';
          }

          if (messageText) {
            messages.push({
              phoneNumberId,
              contactPhone: msg.from,
              contactName: contact?.profile?.name || null,
              messageId: msg.id,
              messageText,
              messageType,
              timestamp: msg.timestamp,
            });
          }
        }
      }
    }

    return messages;
  }
}
