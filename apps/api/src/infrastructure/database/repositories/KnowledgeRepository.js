// infrastructure/database/repositories/KnowledgeRepository.js
// Repositorio para la base de conocimiento y búsqueda vectorial RAG

import { prisma } from '../prisma/client.js';
import { logger } from '../../../shared/logger/logger.js';

export class KnowledgeRepository {
  async findById(id, tenantId) {
    return await prisma.knowledgeDocument.findFirst({
      where: { id, tenantId },
    });
  }

  async findByTenant(tenantId) {
    return await prisma.knowledgeDocument.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create({ tenantId, name, type, content, sourceUrl, filePath, metadata = {} }) {
    return await prisma.knowledgeDocument.create({
      data: { tenantId, name, type: type.toUpperCase(), content, sourceUrl, filePath, metadata },
    });
  }

  async updateStatus(documentId, status, chunkCount = 0, errorMessage = null) {
    return await prisma.knowledgeDocument.update({
      where: { id: documentId },
      data: {
        status: status.toUpperCase(),
        chunkCount,
        ...(errorMessage && { metadata: { error: errorMessage } }),
        updatedAt: new Date(),
      },
    });
  }

  async delete(id, tenantId) {
    // Eliminar chunks vectoriales primero (cascade debería hacerlo, pero por seguridad)
    await prisma.vectorChunk.deleteMany({ where: { documentId: id, tenantId } });
    return await prisma.knowledgeDocument.delete({ where: { id } });
  }

  /**
   * Guarda los chunks vectorizados en la BD
   * @param {Array<{documentId, tenantId, content, embedding, metadata}>} chunks
   */
  async saveVectorChunks(chunks) {
    // Eliminar chunks anteriores del documento
    if (chunks.length > 0) {
      await prisma.vectorChunk.deleteMany({
        where: { documentId: chunks[0].documentId },
      });
    }

    // Insertar nuevos chunks usando SQL crudo para el tipo vector
    for (const chunk of chunks) {
      const embeddingStr = `[${chunk.embedding.join(',')}]`;
      await prisma.$executeRaw`
        INSERT INTO vector_chunks (id, document_id, tenant_id, content, embedding, metadata, created_at)
        VALUES (
          uuid_generate_v4(),
          ${chunk.documentId}::uuid,
          ${chunk.tenantId}::uuid,
          ${chunk.content},
          ${embeddingStr}::vector,
          ${JSON.stringify(chunk.metadata)}::jsonb,
          NOW()
        )
      `;
    }

    logger.info({ count: chunks.length }, 'Chunks vectoriales guardados');
  }

  /**
   * Búsqueda semántica usando similitud coseno con pgvector
   * Retorna los chunks más similares a la pregunta del usuario
   *
   * @param {string} tenantId
   * @param {number[]} queryEmbedding - Vector de la pregunta del usuario
   * @param {number} limit - Número máximo de resultados
   * @returns {Array<{content, metadata, score}>}
   */
  async searchSimilar(tenantId, queryEmbedding, limit = 5) {
    const embeddingStr = `[${queryEmbedding.join(',')}]`;

    const results = await prisma.$queryRaw`
      SELECT 
        vc.content,
        vc.metadata,
        1 - (vc.embedding <=> ${embeddingStr}::vector) AS score
      FROM vector_chunks vc
      INNER JOIN knowledge_documents kd ON kd.id = vc.document_id
      WHERE 
        vc.tenant_id = ${tenantId}::uuid
        AND kd.status = 'READY'
        AND 1 - (vc.embedding <=> ${embeddingStr}::vector) > 0.7  -- Solo resultados relevantes (>70% similitud)
      ORDER BY vc.embedding <=> ${embeddingStr}::vector
      LIMIT ${limit}
    `;

    return results.map(r => ({
      content: r.content,
      metadata: r.metadata,
      score: parseFloat(r.score),
    }));
  }
}
