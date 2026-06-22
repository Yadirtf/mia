// infrastructure/analytics/ClickHouseAdapter.js
// Adaptador para escribir y leer eventos analíticos en ClickHouse

import { createClient } from '@clickhouse/client';
import { logger } from '../../shared/logger/logger.js';

let client = null;

/**
 * Obtiene o crea el cliente ClickHouse (singleton)
 */
export function getClickHouseClient() {
  if (!client) {
    client = createClient({
      url: process.env.CLICKHOUSE_URL || 'http://localhost:8123',
      database: process.env.CLICKHOUSE_DB || 'mia_analytics',
      username: process.env.CLICKHOUSE_USER || 'default',
      password: process.env.CLICKHOUSE_PASSWORD || '',
    });
    logger.info('📊 ClickHouse client inicializado');
  }
  return client;
}

/**
 * Insertar un evento analítico (fire-and-forget, sin bloquear el flujo principal)
 */
export async function trackEvent({
  tenantId,
  eventName,
  eventCategory = 'system',
  conversationId = null,
  userPhone = null,
  agentId = null,
  data = {},
  responseTimeMs = null,
}) {
  try {
    const ch = getClickHouseClient();
    await ch.insert({
      table: 'events',
      values: [{
        tenant_id: tenantId,
        event_name: eventName,
        event_category: eventCategory,
        conversation_id: conversationId,
        user_phone: userPhone,
        agent_id: agentId,
        data: JSON.stringify(data),
        response_time_ms: responseTimeMs,
      }],
      format: 'JSONEachRow',
    });
  } catch (err) {
    // No propagamos errores de analytics — no deben afectar el flujo principal
    logger.warn({ err: err.message, eventName }, '⚠️ Error escribiendo evento a ClickHouse');
  }
}

/**
 * Consultar métricas del dashboard para un tenant (últimos N días)
 */
export async function getDashboardMetrics(tenantId, days = 30) {
  const ch = getClickHouseClient();

  const result = await ch.query({
    query: `
      SELECT
        day,
        messages_received,
        messages_sent,
        new_conversations,
        resolved_conversations,
        handoffs,
        avg_response_time_ms
      FROM daily_metrics
      WHERE tenant_id = {tenantId:String}
        AND day >= today() - {days:UInt32}
      ORDER BY day
    `,
    query_params: { tenantId, days },
    format: 'JSONEachRow',
  });

  return result.json();
}

/**
 * Mensajes por hora (últimas 24h)
 */
export async function getMessagesPerHour(tenantId) {
  const ch = getClickHouseClient();

  const result = await ch.query({
    query: `
      SELECT hour, message_count
      FROM messages_per_hour
      WHERE tenant_id = {tenantId:String}
        AND hour >= now() - INTERVAL 24 HOUR
      ORDER BY hour
    `,
    query_params: { tenantId },
    format: 'JSONEachRow',
  });

  return result.json();
}

/**
 * Cerrar conexión limpiamente
 */
export async function closeClickHouse() {
  if (client) {
    await client.close();
    client = null;
    logger.info('📊 ClickHouse conexión cerrada');
  }
}
