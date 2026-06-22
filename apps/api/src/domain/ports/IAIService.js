// domain/ports/IAIService.js
// Contrato del servicio de inteligencia artificial

/**
 * @interface IAIService
 * Define cómo MIA interactúa con el LLM para generar respuestas.
 * Permite cambiar de Gemini a OpenAI sin modificar los casos de uso.
 */
export class IAIService {
  /**
   * Genera una respuesta de texto basada en el contexto de la conversación
   * y la base de conocimiento del tenant (RAG)
   *
   * @param {Object} params
   * @param {string} params.userMessage - Mensaje del usuario
   * @param {Array} params.conversationHistory - Historial de la conversación
   * @param {string} params.systemPrompt - Instrucciones del sistema (personalidad del bot)
   * @param {Array<{content: string, source: string, score: number}>} params.knowledgeContext - Resultados del RAG
   * @returns {Promise<{text: string, tokensUsed: number, sources: Array}>}
   */
  // eslint-disable-next-line no-unused-vars
  async generateResponse(params) {
    throw new Error('IAIService.generateResponse() debe ser implementado');
  }

  /**
   * Genera un embedding vectorial para un texto (usado en RAG)
   * @param {string} text
   * @returns {Promise<number[]>} - Vector de embeddings
   */
  // eslint-disable-next-line no-unused-vars
  async generateEmbedding(text) {
    throw new Error('IAIService.generateEmbedding() debe ser implementado');
  }

  /**
   * Analiza el sentimiento de un mensaje
   * @param {string} text
   * @returns {Promise<{sentiment: 'positive'|'negative'|'neutral', score: number}>}
   */
  // eslint-disable-next-line no-unused-vars
  async analyzeSentiment(text) {
    throw new Error('IAIService.analyzeSentiment() debe ser implementado');
  }

  /**
   * Genera un resumen de la conversación para el agente humano durante el handoff
   * @param {Array} messages - Mensajes de la conversación
   * @returns {Promise<string>} - Resumen en lenguaje natural
   */
  // eslint-disable-next-line no-unused-vars
  async summarizeConversation(messages) {
    throw new Error('IAIService.summarizeConversation() debe ser implementado');
  }
}
