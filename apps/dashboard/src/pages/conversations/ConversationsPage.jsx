// pages/conversations/ConversationsPage.jsx
import { useState, useEffect } from 'react';
import { api } from '../../services/api.js';
import { MessageSquare, Phone, Clock, Search, Filter } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import './ConversationsPage.css';

const STATUS_LABELS = {
  ACTIVE:     { label: 'Activa',       badge: 'badge-success' },
  HANDOFF:    { label: 'Esperando',    badge: 'badge-warning' },
  WITH_AGENT: { label: 'Con Agente',   badge: 'badge-info'    },
  RESOLVED:   { label: 'Resuelta',     badge: 'badge-muted'   },
  ABANDONED:  { label: 'Abandonada',   badge: 'badge-muted'   },
};

export default function ConversationsPage() {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    loadConversations();
  }, [filter]);

  async function loadConversations() {
    setLoading(true);
    try {
      const params = filter ? { status: filter } : {};
      const res = await api.get('/conversations', { params });
      setConversations(res.data.data || []);
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
    }
  }

  const filtered = conversations.filter(c =>
    !search || c.contactName?.toLowerCase().includes(search.toLowerCase()) ||
    c.contactPhone.includes(search)
  );

  return (
    <div className="conv-layout animate-in">
      {/* ─── Panel izquierdo: lista ─── */}
      <div className="conv-list-panel">
        <div className="conv-list-header">
          <h2>Conversaciones</h2>
          <div className="conv-search">
            <Search size={14} />
            <input
              className="conv-search-input"
              placeholder="Buscar por nombre o teléfono..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="conv-filters">
            {['', 'ACTIVE', 'HANDOFF', 'WITH_AGENT', 'RESOLVED'].map(s => (
              <button
                key={s}
                className={`btn btn-sm ${filter === s ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setFilter(s)}
              >
                {s === '' ? 'Todas' : STATUS_LABELS[s]?.label}
              </button>
            ))}
          </div>
        </div>

        <div className="conv-list">
          {loading ? (
            [...Array(5)].map((_, i) => <div key={i} className="conv-item-skeleton" />)
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <MessageSquare size={40} />
              <p>No hay conversaciones aún</p>
            </div>
          ) : (
            filtered.map(conv => (
              <div
                key={conv.id}
                className={`conv-item ${selected?.id === conv.id ? 'selected' : ''}`}
                onClick={() => setSelected(conv)}
              >
                <div className="avatar">{(conv.contactName || conv.contactPhone)[0].toUpperCase()}</div>
                <div className="conv-item-info">
                  <div className="conv-item-name">
                    {conv.contactName || conv.contactPhone}
                  </div>
                  <div className="conv-item-preview">
                    {conv.messages?.[0]?.content?.substring(0, 50) || 'Sin mensajes'}...
                  </div>
                </div>
                <div className="conv-item-meta">
                  <span className={`badge ${STATUS_LABELS[conv.status]?.badge}`}>
                    {STATUS_LABELS[conv.status]?.label}
                  </span>
                  <span className="conv-item-time">
                    {conv.lastMessageAt
                      ? formatDistanceToNow(new Date(conv.lastMessageAt), { locale: es, addSuffix: true })
                      : '—'}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* ─── Panel derecho: detalle ─── */}
      <div className="conv-detail-panel">
        {selected ? (
          <ConversationDetail conv={selected} onRefresh={loadConversations} />
        ) : (
          <div className="empty-state" style={{ height: '100%' }}>
            <MessageSquare size={60} />
            <h3>Selecciona una conversación</h3>
            <p>Haz clic en cualquier conversación de la lista para ver los mensajes</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ConversationDetail({ conv, onRefresh }) {
  const [messages, setMessages] = useState([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api.get(`/conversations/${conv.id}`).then(res => {
      setMessages(res.data.data?.messages || []);
    });
  }, [conv.id]);

  async function sendMessage() {
    if (!replyText.trim()) return;
    setSending(true);
    try {
      await api.post(`/conversations/${conv.id}/messages`, { text: replyText });
      setReplyText('');
      const res = await api.get(`/conversations/${conv.id}`);
      setMessages(res.data.data?.messages || []);
    } catch {}
    setSending(false);
  }

  return (
    <div className="conv-detail">
      <div className="conv-detail-header">
        <div className="avatar avatar-lg">
          {(conv.contactName || conv.contactPhone)[0].toUpperCase()}
        </div>
        <div>
          <div style={{ fontWeight: 600 }}>{conv.contactName || 'Sin nombre'}</div>
          <div className="text-muted text-sm">{conv.contactPhone}</div>
        </div>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          {conv.status !== 'RESOLVED' && (
            <button className="btn btn-secondary btn-sm" onClick={async () => {
              await api.post(`/conversations/${conv.id}/resolve`);
              onRefresh();
            }}>Resolver</button>
          )}
          {conv.status === 'ACTIVE' && (
            <button className="btn btn-primary btn-sm" onClick={async () => {
              await api.post(`/conversations/${conv.id}/assign`);
              onRefresh();
            }}>Tomar control</button>
          )}
        </div>
      </div>

      <div className="messages-list">
        {messages.map(msg => (
          <div key={msg.id} className={`message message-${msg.role}`}>
            <div className="message-bubble">
              <div className="message-content">{msg.content}</div>
              <div className="message-time">
                {new Date(msg.createdAt).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
        ))}
      </div>

      {(conv.status === 'WITH_AGENT') && (
        <div className="reply-bar">
          <input
            className="input"
            placeholder="Escribe un mensaje como agente..."
            value={replyText}
            onChange={e => setReplyText(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendMessage()}
          />
          <button className="btn btn-primary" onClick={sendMessage} disabled={sending}>
            Enviar
          </button>
        </div>
      )}
    </div>
  );
}
