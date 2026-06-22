// infrastructure/database/repositories/ConversationRepository.js

import { prisma } from '../prisma/client.js';
import { Conversation, ConversationStatus } from '../../../domain/entities/Conversation.js';
import { Message, MessageRole, MessageType } from '../../../domain/entities/Message.js';

export class ConversationRepository {
  _toDomain(data) {
    if (!data) return null;
    return new Conversation({
      id: data.id,
      tenantId: data.tenantId,
      contactPhone: data.contactPhone,
      contactName: data.contactName,
      status: data.status.toLowerCase(),
      assignedAgentId: data.assignedAgentId,
      context: data.context,
      metadata: data.metadata,
      lastMessageAt: data.lastMessageAt,
      resolvedAt: data.resolvedAt,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
      messages: (data.messages || []).map(m => this._messageToDomail(m)),
    });
  }

  _messageToDomail(data) {
    return new Message({
      id: data.id,
      conversationId: data.conversationId,
      tenantId: data.tenantId,
      whatsappMessageId: data.whatsappMessageId,
      role: data.role.toLowerCase(),
      type: data.type.toLowerCase(),
      content: data.content,
      mediaUrl: data.mediaUrl,
      metadata: data.metadata,
      sentiment: data.sentiment,
      tokensUsed: data.tokensUsed,
      deliveryStatus: data.deliveryStatus,
      createdAt: data.createdAt,
    });
  }

  async findActiveByContact(tenantId, contactPhone) {
    const data = await prisma.conversation.findFirst({
      where: {
        tenantId,
        contactPhone,
        status: { not: 'RESOLVED' },
      },
      orderBy: { lastMessageAt: 'desc' },
    });
    return this._toDomain(data);
  }

  async findById(id) {
    const data = await prisma.conversation.findUnique({
      where: { id },
      include: { messages: { orderBy: { createdAt: 'asc' }, take: 20 } },
    });
    return this._toDomain(data);
  }

  async create({ tenantId, contactPhone, contactName, status }) {
    const data = await prisma.conversation.create({
      data: {
        tenantId,
        contactPhone,
        contactName,
        status: status?.toUpperCase() || 'ACTIVE',
        lastMessageAt: new Date(),
      },
    });
    return this._toDomain(data);
  }

  async update(id, updateData) {
    const data = await prisma.conversation.update({
      where: { id },
      data: {
        ...updateData,
        status: updateData.status?.toUpperCase(),
        updatedAt: new Date(),
      },
    });
    return this._toDomain(data);
  }

  async addMessage({ conversationId, tenantId, whatsappMessageId, role, type, content, metadata }) {
    const [message] = await Promise.all([
      prisma.message.create({
        data: {
          conversationId,
          tenantId,
          whatsappMessageId,
          role: role.toUpperCase(),
          type: (type || 'text').toUpperCase(),
          content,
          metadata: metadata || {},
        },
      }),
      // Actualizar lastMessageAt de la conversación
      prisma.conversation.update({
        where: { id: conversationId },
        data: { lastMessageAt: new Date() },
      }),
    ]);

    return this._messageToDomail(message);
  }

  async getRecentMessages(conversationId, limit = 10) {
    const messages = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return messages.reverse().map(m => this._messageToDomail(m));
  }

  async findByTenant(tenantId, { status, page = 1, limit = 20 } = {}) {
    const where = {
      tenantId,
      ...(status && { status: status.toUpperCase() }),
    };

    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        orderBy: { lastMessageAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        },
      }),
      prisma.conversation.count({ where }),
    ]);

    return {
      data: conversations.map(c => this._toDomain(c)),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }
}
