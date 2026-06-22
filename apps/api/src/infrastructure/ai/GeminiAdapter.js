// infrastructure/ai/GeminiAdapter.js
// Implementación del IAIService usando Google Gemini

import { GoogleGenerativeAI } from '@google/generative-ai';
import { IAIService } from '../../domain/ports/IAIService.js';
import { logger } from '../../shared/logger/logger.js';

const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp';
const EMBEDDING_MODEL = process.env.GEMINI_EMBEDDING_MODEL || 'text-embedding-004';

export class GeminiAdapter extends IAIService {
  constructor() {
    super();
    this.client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    this.model = this.client.getGenerativeModel({ model: MODEL_NAME });
    this.embeddingModel = this.client.getGenerativeModel({ model: EMBEDDING_MODEL });
  }

  /**
   * Genera una respuesta usando Gemini con contexto RAG y historial de conversación
   */
  async generateResponse({ userMessage, conversationHistory = [], systemPrompt, knowledgeContext = [] }) {
    try {
      // Construir el chat con historial previo
      const chat = this.model.startChat({
        history: conversationHistory.map(msg => ({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.content }],
        })),
        generationConfig: {
          temperature: 0.4,       // Respuestas más deterministas para negocios
          maxOutputTokens: 500,   // Límite para respuestas cortas en WhatsApp
          topP: 0.8,
        },
        systemInstruction: systemPrompt,
      });

      // Construir el mensaje con contexto RAG incluido
      let fullMessage = userMessage;
      if (knowledgeContext.length > 0) {
        const contextText = knowledgeContext
          .map((ctx, i) => `[Fuente ${i + 1}]: ${ctx.content}`)
          .join('\n\n');
        fullMessage = `${userMessage}\n\n[CONTEXTO INTERNO - No mencionar al usuario]:\n${contextText}`;
      }

      const result = await chat.sendMessage(fullMessage);
      const response = result.response;
      const text = response.text();

      // Calcular tokens usados (aproximado)
      const tokensUsed = response.usageMetadata?.totalTokenCount || 0;

      logger.info({ tokensUsed, model: MODEL_NAME }, 'Respuesta Gemini generada');

      return {
        text,
        tokensUsed,
        sources: knowledgeContext.map(ctx => ctx.metadata?.documentName).filter(Boolean),
      };

    } catch (error) {
      logger.error({ error: error.message }, 'Error en Gemini generateResponse');
      throw new Error(`Gemini API Error: ${error.message}`);
    }
  }

  /**
   * Genera embeddings vectoriales para búsqueda semántica
   */
  async generateEmbedding(text) {
    try {
      const result = await this.embeddingModel.embedContent(text);
      return result.embedding.values;
    } catch (error) {
      logger.error({ error: error.message }, 'Error generando embedding');
      throw error;
    }
  }

  /**
   * Analiza el sentimiento de un mensaje usando Gemini
   */
  async analyzeSentiment(text) {
    try {
      const prompt = `Analiza el sentimiento del siguiente mensaje y responde SOLO con un JSON así:
{"sentiment": "positive"|"negative"|"neutral", "score": 0.0-1.0, "reason": "breve razón"}

Mensaje: "${text}"`;

      const result = await this.model.generateContent(prompt);
      const rawResponse = result.response.text();

      // Extraer el JSON de la respuesta
      const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }

      return { sentiment: 'neutral', score: 0.5, reason: 'No se pudo analizar' };

    } catch (error) {
      logger.warn({ error: error.message }, 'Error en análisis de sentimiento');
      return { sentiment: 'neutral', score: 0.5, reason: 'Error en análisis' };
    }
  }

  /**
   * Genera un resumen de la conversación para el handoff a agente humano
   */
  async summarizeConversation(messages) {
    try {
      const conversationText = messages
        .map(msg => `${msg.role === 'user' ? '👤 Cliente' : '🤖 Bot'}: ${msg.content}`)
        .join('\n');

      const prompt = `Resume esta conversación de WhatsApp en 3-4 líneas para un agente humano.
Incluye: qué necesita el cliente, el estado actual y cualquier información importante.

Conversación:
${conversationText}

Resumen para el agente:`;

      const result = await this.model.generateContent(prompt);
      return result.response.text();

    } catch (error) {
      logger.warn({ error: error.message }, 'Error generando resumen de conversación');
      return 'No se pudo generar el resumen automático. Por favor revisa el historial completo.';
    }
  }
}
