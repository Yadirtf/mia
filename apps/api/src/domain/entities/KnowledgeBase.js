// domain/entities/KnowledgeBase.js — Entidad: Base de Conocimiento del negocio

export const DocumentStatus = {
  PENDING: 'pending',       // Esperando procesamiento
  PROCESSING: 'processing', // Siendo vectorizado
  READY: 'ready',           // Listo para consultas RAG
  ERROR: 'error',           // Falló el procesamiento
};

export const DocumentType = {
  PDF: 'pdf',
  TEXT: 'text',
  URL: 'url',
  FAQ: 'faq',       // Pregunta-respuesta manual
  DOCX: 'docx',
};

export class KnowledgeDocument {
  constructor({
    id,
    tenantId,
    name,
    type,
    content = null,
    sourceUrl = null,
    filePath = null,
    status = DocumentStatus.PENDING,
    chunkCount = 0,
    metadata = {},
    createdAt,
    updatedAt,
  }) {
    this.id = id;
    this.tenantId = tenantId;
    this.name = name;
    this.type = type;
    this.content = content;
    this.sourceUrl = sourceUrl;
    this.filePath = filePath;
    this.status = status;
    this.chunkCount = chunkCount;
    this.metadata = metadata;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
  }

  isReady() {
    return this.status === DocumentStatus.READY;
  }

  isProcessing() {
    return this.status === DocumentStatus.PROCESSING;
  }

  markAsProcessing() {
    this.status = DocumentStatus.PROCESSING;
    return this;
  }

  markAsReady(chunkCount) {
    this.status = DocumentStatus.READY;
    this.chunkCount = chunkCount;
    return this;
  }

  markAsError(errorMessage) {
    this.status = DocumentStatus.ERROR;
    this.metadata.error = errorMessage;
    this.metadata.errorAt = new Date().toISOString();
    return this;
  }
}

export class KnowledgeBase {
  constructor({ tenantId, documents = [] }) {
    this.tenantId = tenantId;
    this.documents = documents;
  }

  getReadyDocuments() {
    return this.documents.filter(doc => doc.isReady());
  }

  getTotalChunks() {
    return this.documents.reduce((sum, doc) => sum + (doc.chunkCount || 0), 0);
  }

  hasKnowledge() {
    return this.getReadyDocuments().length > 0;
  }
}
