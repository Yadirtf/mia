-- ══════════════════════════════════════════════════
-- MIA Analytics — Esquema ClickHouse
-- Motor: MergeTree (optimizado para inserciones masivas)
-- ══════════════════════════════════════════════════

CREATE DATABASE IF NOT EXISTS mia_analytics;

-- Eventos genéricos del sistema
CREATE TABLE IF NOT EXISTS mia_analytics.events (
    tenant_id       String,
    event_name      LowCardinality(String),
    event_category  LowCardinality(String),
    conversation_id Nullable(String),
    user_phone      Nullable(String),
    agent_id        Nullable(String),
    data            String DEFAULT '{}',
    response_time_ms Nullable(UInt32),
    created_at      DateTime DEFAULT now()
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(created_at)
ORDER BY (tenant_id, event_name, created_at)
TTL created_at + INTERVAL 12 MONTH;

-- Vista materializada: Mensajes por hora por tenant
CREATE MATERIALIZED VIEW IF NOT EXISTS mia_analytics.messages_per_hour
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(hour)
ORDER BY (tenant_id, hour)
AS SELECT
    tenant_id,
    toStartOfHour(created_at) AS hour,
    count() AS message_count
FROM mia_analytics.events
WHERE event_name IN ('message_received', 'message_sent')
GROUP BY tenant_id, hour;

-- Vista materializada: Métricas diarias por tenant
CREATE MATERIALIZED VIEW IF NOT EXISTS mia_analytics.daily_metrics
ENGINE = SummingMergeTree()
PARTITION BY toYYYYMM(day)
ORDER BY (tenant_id, day)
AS SELECT
    tenant_id,
    toDate(created_at) AS day,
    countIf(event_name = 'message_received') AS messages_received,
    countIf(event_name = 'message_sent') AS messages_sent,
    countIf(event_name = 'conversation_created') AS new_conversations,
    countIf(event_name = 'conversation_resolved') AS resolved_conversations,
    countIf(event_name = 'handoff_triggered') AS handoffs,
    avgIf(response_time_ms, response_time_ms > 0) AS avg_response_time_ms
FROM mia_analytics.events
GROUP BY tenant_id, day;

-- Vista materializada: Tiempos de respuesta por hora
CREATE MATERIALIZED VIEW IF NOT EXISTS mia_analytics.response_times
ENGINE = AggregatingMergeTree()
PARTITION BY toYYYYMM(hour)
ORDER BY (tenant_id, hour)
AS SELECT
    tenant_id,
    toStartOfHour(created_at) AS hour,
    avgState(response_time_ms) AS avg_ms,
    maxState(response_time_ms) AS max_ms,
    minState(response_time_ms) AS min_ms,
    quantileState(0.95)(response_time_ms) AS p95_ms
FROM mia_analytics.events
WHERE response_time_ms > 0
GROUP BY tenant_id, hour;
