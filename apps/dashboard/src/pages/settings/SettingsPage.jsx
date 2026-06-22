// pages/settings/SettingsPage.jsx — Configuración del bot y WhatsApp
import { useState } from 'react';
import { useAuthStore } from '../../store/authStore.js';
import { api } from '../../services/api.js';
import toast from 'react-hot-toast';
import { Bot, Smartphone, Save, Loader2, ExternalLink } from 'lucide-react';
import './SettingsPage.css';

const TONES = [
  { value: 'professional', label: '💼 Profesional', desc: 'Formal y cordial' },
  { value: 'friendly', label: '😊 Amigable', desc: 'Cercano y casual' },
  { value: 'technical', label: '⚙️ Técnico', desc: 'Preciso y detallado' },
  { value: 'sales', label: '🎯 Ventas', desc: 'Orientado a conversión' },
];

export default function SettingsPage() {
  const { tenant, updateTenant } = useAuthStore();
  const [activeSection, setActiveSection] = useState('bot');
  const [botSettings, setBotSettings] = useState({
    botName: tenant?.settings?.botName || 'Asistente',
    botTone: tenant?.settings?.botTone || 'professional',
    greeting: tenant?.settings?.greeting || '',
    fallbackMessage: tenant?.settings?.fallbackMessage || '',
    handoffKeywords: (tenant?.settings?.handoffKeywords || []).join(', '),
  });
  const [wpConfig, setWpConfig] = useState({
    phoneNumberId: '',
    wabaId: '',
    accessToken: '',
    appSecret: '',
    displayPhone: '',
  });
  const [saving, setSaving] = useState(false);

  async function saveBotSettings(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const settings = {
        ...botSettings,
        handoffKeywords: botSettings.handoffKeywords.split(',').map(k => k.trim()).filter(Boolean),
      };
      await api.patch('/tenants/settings', { settings });
      updateTenant({ settings });
      toast.success('Configuración guardada correctamente');
    } catch {
      toast.error('Error al guardar la configuración');
    } finally {
      setSaving(false);
    }
  }

  async function saveWhatsApp(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/tenants/whatsapp', wpConfig);
      toast.success('WhatsApp conectado correctamente 🎉');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al conectar WhatsApp');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="settings-page animate-in">
      <h1 style={{ marginBottom: 24 }}>Configuración</h1>

      <div className="settings-layout">
        {/* Sidebar de secciones */}
        <div className="settings-nav">
          {[
            { id: 'bot', icon: Bot, label: 'Personalidad del Bot' },
            { id: 'whatsapp', icon: Smartphone, label: 'WhatsApp' },
          ].map(s => (
            <button
              key={s.id}
              className={`settings-nav-item ${activeSection === s.id ? 'active' : ''}`}
              onClick={() => setActiveSection(s.id)}
            >
              <s.icon size={16} />
              {s.label}
            </button>
          ))}
        </div>

        {/* Contenido */}
        <div className="settings-content">
          {/* ─── Sección: Personalidad del Bot ─── */}
          {activeSection === 'bot' && (
            <div className="card animate-in">
              <h3 style={{ marginBottom: 4 }}>Personalidad del Bot</h3>
              <p className="text-secondary" style={{ marginBottom: 24, fontSize: 14 }}>
                Define cómo se presenta y responde tu asistente virtual
              </p>

              <form onSubmit={saveBotSettings} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div>
                  <label className="label">Nombre del asistente</label>
                  <input className="input" placeholder="ej. Sofía, Carlos, Asistente..."
                    value={botSettings.botName}
                    onChange={e => setBotSettings(s => ({ ...s, botName: e.target.value }))} />
                  <p className="text-xs text-muted" style={{ marginTop: 4 }}>
                    Este nombre aparecerá cuando el bot se presente al cliente
                  </p>
                </div>

                <div>
                  <label className="label">Tono de comunicación</label>
                  <div className="tone-grid">
                    {TONES.map(t => (
                      <div
                        key={t.value}
                        className={`tone-option ${botSettings.botTone === t.value ? 'selected' : ''}`}
                        onClick={() => setBotSettings(s => ({ ...s, botTone: t.value }))}
                      >
                        <div className="tone-label">{t.label}</div>
                        <div className="tone-desc">{t.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label">Mensaje de bienvenida</label>
                  <textarea className="input" rows={3}
                    placeholder={`¡Hola! Soy el asistente virtual de ${tenant?.name}. ¿En qué puedo ayudarte?`}
                    value={botSettings.greeting}
                    onChange={e => setBotSettings(s => ({ ...s, greeting: e.target.value }))}
                    style={{ resize: 'vertical' }} />
                </div>

                <div>
                  <label className="label">Mensaje cuando no sabe responder</label>
                  <input className="input"
                    placeholder="No tengo esa información, ¿quieres hablar con uno de nuestros asesores?"
                    value={botSettings.fallbackMessage}
                    onChange={e => setBotSettings(s => ({ ...s, fallbackMessage: e.target.value }))} />
                </div>

                <div>
                  <label className="label">Palabras clave para transferir a humano</label>
                  <input className="input"
                    placeholder="humano, agente, persona, urgente, queja (separadas por comas)"
                    value={botSettings.handoffKeywords}
                    onChange={e => setBotSettings(s => ({ ...s, handoffKeywords: e.target.value }))} />
                  <p className="text-xs text-muted" style={{ marginTop: 4 }}>
                    Cuando el cliente escriba alguna de estas palabras, se activa el handoff a un agente humano
                  </p>
                </div>

                <button type="submit" className="btn btn-primary" disabled={saving} style={{ alignSelf: 'flex-start' }}>
                  {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Save size={14} />}
                  Guardar cambios
                </button>
              </form>
            </div>
          )}

          {/* ─── Sección: WhatsApp ─── */}
          {activeSection === 'whatsapp' && (
            <div className="card animate-in">
              <h3 style={{ marginBottom: 4 }}>Conectar WhatsApp Business</h3>
              <p className="text-secondary" style={{ marginBottom: 16, fontSize: 14 }}>
                Ingresa las credenciales de tu cuenta de WhatsApp Business API de Meta
              </p>

              <div className="info-box">
                <p style={{ fontSize: 13, color: 'var(--color-accent-400)', marginBottom: 8 }}>
                  📋 ¿Cómo obtener estas credenciales?
                </p>
                <ol style={{ fontSize: 13, color: 'var(--text-secondary)', paddingLeft: 20, lineHeight: 2 }}>
                  <li>Ve a <strong>Meta for Developers</strong> → Tu App → WhatsApp</li>
                  <li>Crea un número de prueba o conecta tu número de negocio</li>
                  <li>Copia el <strong>Phone Number ID</strong> y <strong>WABA ID</strong></li>
                  <li>Genera un <strong>Access Token permanente</strong> en Business Manager</li>
                </ol>
                <a href="https://developers.facebook.com/docs/whatsapp/cloud-api/get-started"
                  target="_blank" rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}>
                  <ExternalLink size={12} />
                  Ver guía oficial de Meta
                </a>
              </div>

              <form onSubmit={saveWhatsApp} style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 20 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                  <div>
                    <label className="label">Phone Number ID</label>
                    <input className="input" placeholder="1234567890..."
                      value={wpConfig.phoneNumberId}
                      onChange={e => setWpConfig(c => ({ ...c, phoneNumberId: e.target.value }))} required />
                  </div>
                  <div>
                    <label className="label">WABA ID</label>
                    <input className="input" placeholder="1234567890..."
                      value={wpConfig.wabaId}
                      onChange={e => setWpConfig(c => ({ ...c, wabaId: e.target.value }))} required />
                  </div>
                </div>
                <div>
                  <label className="label">Access Token (permanente)</label>
                  <input className="input" type="password" placeholder="EAAB..."
                    value={wpConfig.accessToken}
                    onChange={e => setWpConfig(c => ({ ...c, accessToken: e.target.value }))} required />
                  <p className="text-xs text-muted" style={{ marginTop: 4 }}>Este token se guarda encriptado en nuestra base de datos</p>
                </div>
                <div>
                  <label className="label">App Secret</label>
                  <input className="input" type="password" placeholder="abc123..."
                    value={wpConfig.appSecret}
                    onChange={e => setWpConfig(c => ({ ...c, appSecret: e.target.value }))} required />
                </div>
                <div>
                  <label className="label">Número de teléfono (para mostrar)</label>
                  <input className="input" placeholder="+52 55 1234 5678"
                    value={wpConfig.displayPhone}
                    onChange={e => setWpConfig(c => ({ ...c, displayPhone: e.target.value }))} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={saving} style={{ alignSelf: 'flex-start' }}>
                  {saving ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <Smartphone size={14} />}
                  Conectar WhatsApp
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
