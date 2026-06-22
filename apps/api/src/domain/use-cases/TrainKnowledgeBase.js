// domain/use-cases/TrainKnowledgeBase.js
// Caso de uso: Procesar y vectorizar documentos para el motor RAG

import { DocumentStatus, DocumentType } from '../entities/KnowledgeBase.js';
import { logger } from '../../shared/logger/logger.js';

export class TrainKnowledgeBase {
  /**
   * @param {Object} deps
   * @param {Object} deps.knowledgeRepository
   * @param {import('../ports/IAIService').IAIService} deps.aiService
   * @param {Object} deps.documentParser - Servicio para extraer texto de archivos
   */
  constructor({ knowledgeRepository, aiService, documentParser }) {
    this.knowledgeRepository = knowledgeRepository;
    this.aiService = aiService;
    this.documentParser = documentParser;
  }

  /**
   * Procesa un documento y lo vectoriza para búsqueda semántica
   * @param {Object} input
   * @param {string} input.tenantId
   * @param {string} input.documentId
   */
  async execute({ tenantId, documentId }) {
    logger.info({ tenantId, documentId }, '🧠 Iniciando entrenamiento de base de conocimiento');

    // ── PASO 1: Cargar el documento ───────────────────────────
    const document = await this.knowledgeRepository.findById(documentId, tenantId);
    if (!document) {
      throw new Error(`Documento ${documentId} no encontrado`);
    }

    // ── PASO 2: Marcar como procesando ───────────────────────
    await this.knowledgeRepository.updateStatus(documentId, DocumentStatus.PROCESSING);

    try {
      // ── PASO 3: Extraer texto del documento ─────────────────
      let rawText = '';

      switch (document.type) {
        case DocumentType.PDF:
          rawText = await this.documentParser.parsePDF(document.filePath);
          break;
        case DocumentType.URL:
          rawText = await this.documentParser.parseURL(document.sourceUrl);
          break;
        case DocumentType.TEXT:
        case DocumentType.FAQ:
          rawText = document.content;
          break;
        case DocumentType.DOCX:
          rawText = await this.documentParser.parseDOCX(document.filePath);
          break;
        default:
          throw new Error(`Tipo de documento no soportado: ${document.type}`);
      }

      if (!rawText || rawText.trim().length === 0) {
        throw new Error('El documento no contiene texto extraíble');
      }

      logger.info({ documentId, chars: rawText.length }, 'Texto extraído del documento');

      // ── PASO 4: Dividir en chunks (fragmentos) ───────────────
      // Chunks de ~500 tokens con solapamiento de 50 tokens para mantener contexto
      const chunks = this._splitIntoChunks(rawText, 1500, 200);
      logger.info({ documentId, chunks: chunks.length }, 'Documento dividido en chunks');

      // ── PASO 5: Generar embeddings para cada chunk ───────────
      const vectorChunks = [];
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const embedding = await this.aiService.generateEmbedding(chunk);

        vectorChunks.push({
          documentId,
          tenantId,
          content: chunk,
          embedding,
          metadata: {
            documentName: document.name,
            chunkIndex: i,
            totalChunks: chunks.length,
            documentType: document.type,
          },
        });

        // Pequeña pausa para no saturar la API de embeddings
        if (i % 10 === 0 && i > 0) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      // ── PASO 6: Guardar chunks vectorizados en la BD ─────────
      await this.knowledgeRepository.saveVectorChunks(vectorChunks);

      // ── PASO 7: Marcar documento como listo ──────────────────
      await this.knowledgeRepository.updateStatus(documentId, DocumentStatus.READY, chunks.length);

      logger.info({ documentId, chunks: chunks.length }, '✅ Base de conocimiento actualizada correctamente');

      return {
        success: true,
        documentId,
        chunksGenerated: chunks.length,
      };

    } catch (error) {
      logger.error({ error, documentId }, '❌ Error al procesar documento');
      await this.knowledgeRepository.updateStatus(documentId, DocumentStatus.ERROR, 0, error.message);
      throw error;
    }
  }

  /**
   * Divide texto en chunks con solapamiento para mantener contexto
   * @param {string} text - Texto completo
   * @param {number} chunkSize - Tamaño en caracteres
   * @param {number} overlap - Solapamiento entre chunks
   * @returns {string[]}
   */
  _splitIntoChunks(text, chunkSize = 1500, overlap = 200) {
    const chunks = [];
    const sentences = text.split(/(?<=[.!?])\s+/); // Dividir por oraciones
    let currentChunk = '';

    for (const sentence of sentences) {
      if ((currentChunk + sentence).length <= chunkSize) {
        currentChunk += (currentChunk ? ' ' : '') + sentence;
      } else {
        if (currentChunk) {
          chunks.push(currentChunk.trim());
          // Solapamiento: mantener las últimas palabras para contexto
          const words = currentChunk.split(' ');
          const overlapWords = words.slice(-Math.floor(overlap / 5));
          currentChunk = overlapWords.join(' ') + ' ' + sentence;
        } else {
          chunks.push(sentence.trim());
          currentChunk = '';
        }
      }
    }

    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    return chunks.filter(chunk => chunk.length > 50); // Filtrar chunks muy pequeños
  }
}
