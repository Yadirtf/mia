// pages/dashboard/DashboardPage.jsx — Página principal del dashboard con métricas
import { useState, useEffect } from 'react';
import { useAuthStore } from '../../store/authStore.js';
import { api } from '../../services/api.js';
import {
  MessageSquare, TrendingUp, Zap, Users, ArrowUpRight,
  Bot, Handshake, CheckCircle, AlertCircle
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts';
import './DashboardPage.css';

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div className="chart-tooltip">
        <div className="chart-tooltip-label">{label}</div>
        <div className="chart-tooltip-value">{payload[0]?.value} conversaciones</div>
      </div>
    );
  }
  return null;
};

export default function DashboardPage() {
  const { tenant, user } = useAuthStore();
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMetrics() {
      try {
        const res = await api.get('/analytics/dashboard');
        setMetrics(res.data);
      } catch {
        // Usar datos de ejemplo si la API falla
        setMetrics({
          summary: { totalConversations: 0, activeConversations: 0, resolvedToday: 0, handoffs: 0, resolutionRate: 0 },
          charts: { dailyConversations: [] },
        });
      } finally {
        setLoading(false);
      }
    }
    loadMetrics();
  }, []);

  const stats = [
    {
      label: 'Conversaciones Totales',
      value: metrics?.summary.totalConversations ?? '—',
      icon: MessageSquare,
      color: 'brand',
      trend: '+12% este mes',
    },
    {
      label: 'Activas Ahora',
      value: metrics?.summary.activeConversations ?? '—',
      icon: Zap,
      color: 'cyan',
      trend: 'en tiempo real',
    },
    {
      label: 'Resueltas Hoy',
      value: metrics?.summary.resolvedToday ?? '—',
      icon: CheckCircle,
      color: 'success',
      trend: 'por el bot automáticamente',
    },
    {
      label: 'Tasa de Resolución IA',
      value: metrics?.summary.resolutionRate ? `${metrics.summary.resolutionRate}%` : '—',
      icon: Bot,
      color: 'brand',
      trend: 'sin intervención humana',
    },
  ];

  return (
    <div className="dashboard animate-in">
      {/* ─── Saludo ─────────────────────────────── */}
      <div className="dashboard-header">
        <div>
          <h1>Buenos días, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="text-secondary" style={{ marginTop: 4 }}>
            Aquí está el resumen de <strong style={{ color: 'var(--text-primary)' }}>{tenant?.name}</strong>
          </p>
        </div>
        <div className="dashboard-plan-badge">
          <Zap size={14} />
          Plan {tenant?.plan?.toLowerCase()}
        </div>
      </div>

      {/* ─── Tarjetas de métricas ────────────────── */}
      {loading ? (
        <div className="stats-grid">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="stat-card stat-card-skeleton" />
          ))}
        </div>
      ) : (
        <div className="stats-grid">
          {stats.map((stat, i) => (
            <div key={i} className={`stat-card stat-card-${stat.color}`}>
              <div className="stat-icon">
                <stat.icon size={20} />
              </div>
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
              <div className="stat-trend">
                <ArrowUpRight size={12} />
                {stat.trend}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─── Gráfica + Actividad reciente ────────── */}
      <div className="dashboard-grid-2">
        {/* Gráfica de conversaciones */}
        <div className="card">
          <div className="card-header-row">
            <h3>Conversaciones (7 días)</h3>
            <span className="badge badge-info">Por día</span>
          </div>
          <div className="chart-container">
            {metrics?.charts.dailyConversations?.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={metrics.charts.dailyConversations}>
                  <defs>
                    <linearGradient id="gradConv" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="date" stroke="#64647a" fontSize={11}
                    tickFormatter={d => d.split('-').slice(1).join('/')} />
                  <YAxis stroke="#64647a" fontSize={11} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="conversations"
                    stroke="#6366f1" fill="url(#gradConv)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">
                <MessageSquare size={40} />
                <p>Las métricas aparecerán cuando lleguen tus primeras conversaciones</p>
              </div>
            )}
          </div>
        </div>

        {/* Estado del bot */}
        <div className="card">
          <div className="card-header-row">
            <h3>Estado del Sistema</h3>
          </div>
          <div className="status-list">
            <StatusItem
              label="Bot de WhatsApp"
              status={tenant?.whatsappConfig ? 'active' : 'inactive'}
              desc={tenant?.whatsappConfig ? 'Conectado y respondiendo' : 'Pendiente de configuración'}
            />
            <StatusItem
              label="Base de Conocimiento"
              status="active"
              desc="IA lista para responder"
            />
            <StatusItem
              label="Live Chat"
              status="active"
              desc="Agentes disponibles"
            />
            <StatusItem
              label="WhatsApp Cloud API"
              status={tenant?.whatsappConfig?.isVerified ? 'active' : 'warning'}
              desc={tenant?.whatsappConfig?.isVerified ? 'API verificada' : 'Configura tu número'}
            />
          </div>

          {!tenant?.whatsappConfig && (
            <a href="/settings" className="btn btn-primary w-full" style={{ marginTop: 16, justifyContent: 'center', textDecoration: 'none' }}>
              <Zap size={14} />
              Conectar WhatsApp
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function StatusItem({ label, status, desc }) {
  const config = {
    active:   { dot: 'active',  badge: 'badge-success', text: 'Activo' },
    inactive: { dot: '',        badge: 'badge-muted',   text: 'Inactivo' },
    warning:  { dot: 'handoff', badge: 'badge-warning', text: 'Atención' },
  }[status] || {};

  return (
    <div className="status-item">
      <div>
        <div className="status-item-label">{label}</div>
        <div className="status-item-desc">{desc}</div>
      </div>
      <span className={`badge ${config.badge}`}>
        <span className={`status-dot ${config.dot}`} style={{ width: 6, height: 6 }} />
        {config.text}
      </span>
    </div>
  );
}
