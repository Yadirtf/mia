// interfaces/http/routes/analytics.routes.js
import { authMiddleware } from '../middlewares/AuthMiddleware.js';
import { prisma } from '../../../infrastructure/database/prisma/client.js';
import { getDashboardMetrics, getMessagesPerHour } from '../../../infrastructure/analytics/ClickHouseAdapter.js';

export async function analyticsRoutes(fastify) {
  fastify.addHook('preHandler', authMiddleware);

  // GET /analytics/dashboard — Métricas principales
  fastify.get('/dashboard', async (request) => {
    const tenantId = request.tenantId;

    // 1. Estado actual (muy rápido en Postgres)
    const [totalConversations, activeConversations] = await Promise.all([
      prisma.conversation.count({ where: { tenantId } }),
      prisma.conversation.count({ where: { tenantId, status: 'ACTIVE' } }),
    ]);

    // 2. Analíticas históricas (ultra rápido en ClickHouse)
    const chMetrics = await getDashboardMetrics(tenantId, 7); // Últimos 7 días

    // Encontrar datos de hoy
    const todayStr = new Date().toISOString().split('T')[0];
    const todayMetrics = chMetrics.find(m => m.day === todayStr) || {
      resolved_conversations: 0,
      handoffs: 0,
    };

    // Calcular totales de los últimos 7 días
    const totalResolved7d = chMetrics.reduce((sum, m) => sum + Number(m.resolved_conversations || 0), 0);
    const totalHandoffs7d = chMetrics.reduce((sum, m) => sum + Number(m.handoffs || 0), 0);
    const totalConvs7d = chMetrics.reduce((sum, m) => sum + Number(m.new_conversations || 0), 0);

    // Tasa de resolución (estimada con base en los últimos 7 días usando ClickHouse)
    const resolutionRate = totalConvs7d > 0
      ? Math.round((totalResolved7d / totalConvs7d) * 100)
      : 0;

    // Preparar gráfica diaria
    const dailyConversations = chMetrics.map(m => ({
      date: m.day,
      conversations: Number(m.new_conversations || 0)
    }));

    // Asegurarse de tener 7 días para la gráfica aunque ClickHouse no tenga datos
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().split('T')[0];
    }).reverse();

    const chartData = last7Days.map(date => {
      const existing = dailyConversations.find(c => c.date === date);
      return existing || { date, conversations: 0 };
    });

    return {
      summary: {
        totalConversations,
        activeConversations,
        resolvedToday: Number(todayMetrics.resolved_conversations || 0),
        handoffs: Number(todayMetrics.handoffs || 0),
        resolutionRate,
      },
      charts: {
        dailyConversations: chartData,
      },
    };
  });

  // GET /analytics/metrics — Métricas de alto rendimiento desde ClickHouse
  fastify.get('/metrics', async (request) => {
    const tenantId = request.tenantId;
    const days = Number(request.query.days) || 30;

    const [dailyMetrics, hourlyMessages] = await Promise.all([
      getDashboardMetrics(tenantId, days),
      getMessagesPerHour(tenantId),
    ]);

    return { dailyMetrics, hourlyMessages };
  });
}

export async function tenantRoutes(fastify) {
  fastify.addHook('preHandler', authMiddleware);

  fastify.get('/settings', async (request) => {
    const tenant = await prisma.tenant.findUnique({
      where: { id: request.tenantId },
      include: { whatsappConfig: { select: { phoneNumberId: true, displayPhone: true, isVerified: true } } },
    });
    return { data: tenant };
  });

  fastify.patch('/settings', async (request) => {
    const { name, industry, phone, settings } = request.body;
    const updated = await prisma.tenant.update({
      where: { id: request.tenantId },
      data: { ...(name && { name }), ...(industry && { industry }), ...(phone && { phone }), ...(settings && { settings }) },
    });
    return { data: updated };
  });

  fastify.post('/onboarding', async (request) => {
    const { botName, botTone, knowledgeText } = request.body;
    
    // Actualizar configuración del bot en el tenant
    const tenant = await prisma.tenant.findUnique({ where: { id: request.tenantId } });
    const currentSettings = typeof tenant.settings === 'object' && tenant.settings !== null ? tenant.settings : {};
    
    await prisma.tenant.update({
      where: { id: request.tenantId },
      data: {
        settings: {
          ...currentSettings,
          botPersonality: {
            name: botName || 'Asistente',
            tone: botTone || 'Profesional',
          }
        }
      }
    });

    // Si se proporcionó texto de conocimiento, crear el documento y encolarlo
    if (knowledgeText && knowledgeText.length >= 10) {
      const document = await prisma.knowledgeDocument.create({
        data: {
          tenantId: request.tenantId,
          name: 'Información General (Onboarding)',
          type: 'TEXT',
          content: knowledgeText,
        }
      });

      // Importar knowledgeQueue localmente para evitar dependencias circulares si las hay
      const { knowledgeQueue } = await import('../../../infrastructure/queue/messageQueue.js');
      await knowledgeQueue.add('train_document', {
        tenantId: request.tenantId,
        documentId: document.id,
      });
    }

    return { message: 'Onboarding completado' };
  });
}

export async function liveChatRoutes(fastify) {
  // WebSocket para el panel Live Chat en tiempo real
  fastify.get('/ws', { websocket: true }, (connection, request) => {
    connection.socket.on('message', (message) => {
      // Reenviar mensajes a los clientes conectados del mismo tenant
      connection.socket.send(JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() }));
    });

    connection.socket.on('close', () => {
      // Cleanup cuando el agente desconecta
    });
  });
}
