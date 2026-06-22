// pages/onboarding/OnboardingPage.jsx — Wizard de configuración inicial
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';
import { api } from '../../services/api.js';
import toast from 'react-hot-toast';
import { CheckCircle, ArrowRight, Bot, Smartphone, BookOpen, Zap } from 'lucide-react';
import './OnboardingPage.css';

const STEPS = [
  { id: 1, icon: Bot, title: 'Personaliza tu bot', desc: 'Dale un nombre y tono a tu asistente' },
  { id: 2, icon: BookOpen, title: 'Agrega información', desc: 'Cuéntanos sobre tu negocio' },
  { id: 3, icon: Smartphone, title: 'Conecta WhatsApp', desc: 'Vincula tu número de negocio' },
  { id: 4, icon: Zap, title: '¡Listo!', desc: 'Tu bot está en línea' },
];

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({ botName: '', botTone: 'Profesional', knowledgeText: '' });
  const [saving, setSaving] = useState(false);
  const { tenant, updateTenant } = useAuthStore();
  const navigate = useNavigate();

  function goNext() {
    if (step < 4) setStep(s => s + 1);
    else navigate('/dashboard');
  }

  async function submitOnboarding() {
    setSaving(true);
    try {
      await api.post('/analytics/onboarding', formData);
      toast.success('Configuración guardada. Entrenando IA...');
      setStep(3);
    } catch (err) {
      toast.error('Error al guardar configuración');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="onboarding">
      <div className="onboarding-sidebar">
        <div className="onboarding-logo">🤖 MIA</div>
        <h2>Configuración inicial</h2>
        <p>Completa estos pasos para tener tu bot activo en WhatsApp</p>

        <div className="onboarding-steps">
          {STEPS.map(s => (
            <div key={s.id} className={`onb-step ${step === s.id ? 'current' : step > s.id ? 'done' : ''}`}>
              <div className="onb-step-icon">
                {step > s.id ? <CheckCircle size={16} /> : <s.icon size={16} />}
              </div>
              <div>
                <div className="onb-step-title">{s.title}</div>
                <div className="onb-step-desc">{s.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="onboarding-content">
        {step === 1 && (
          <div className="onb-section animate-in">
            <h2>¿Cómo se llamará tu asistente?</h2>
            <p>Tu bot se presentará con este nombre al atender a tus clientes.</p>
            <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="label">Nombre del asistente</label>
                <input className="input" placeholder="ej. Sofía, Carlos, Asistente..." style={{ maxWidth: 400 }}
                       value={formData.botName} onChange={e => setFormData(f => ({ ...f, botName: e.target.value }))} />
              </div>
              <div>
                <label className="label">Selecciona un tono</label>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {['💼 Profesional', '😊 Amigable', '🎯 Orientado a ventas'].map(t => (
                    <div key={t} className={`onb-tone-chip ${formData.botTone === t.split(' ')[1] ? 'active' : ''}`}
                         onClick={() => setFormData(f => ({ ...f, botTone: t.split(' ')[1] }))}>
                      {t}
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <button className="btn btn-primary" onClick={goNext} style={{ marginTop: 32 }}>
              Siguiente <ArrowRight size={14} />
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="onb-section animate-in">
            <h2>Cuéntale a tu bot sobre tu negocio</h2>
            <p>Agrega información básica. Puedes añadir más después desde el panel.</p>
            <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="label">¿Qué hace tu negocio? ¿Cuáles son tus productos/servicios?</label>
                <textarea className="input" rows={6}
                  placeholder={`Ejemplo:\nSomos una pizzería con 10 años de experiencia.\nOfrecemos: Pizza personal ($80), Pizza mediana ($150), Pizza grande ($220)\nHorario: Lun-Sab 12:00-22:00, Dom 12:00-20:00\nDelivery: Sí, en toda la ciudad con costo de $30\nPedidos: 55-1234-5678 o WhatsApp`}
                  style={{ resize: 'vertical', maxWidth: '100%' }}
                  value={formData.knowledgeText} onChange={e => setFormData(f => ({ ...f, knowledgeText: e.target.value }))} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 32 }}>
              <button className="btn btn-secondary" onClick={() => setStep(1)} disabled={saving}>Atrás</button>
              <button className="btn btn-primary" onClick={submitOnboarding} disabled={saving}>
                {saving ? 'Guardando...' : <>Guardar y continuar <ArrowRight size={14} /></>}
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="onb-section animate-in">
            <h2>Conecta WhatsApp Business</h2>
            <p>Puedes hacerlo ahora o más tarde desde Configuración.</p>
            <div className="onb-whatsapp-options">
              <div className="onb-option" onClick={() => navigate('/settings#whatsapp')}>
                <Smartphone size={24} />
                <div>
                  <div style={{ fontWeight: 600 }}>Conectar ahora</div>
                  <div className="text-sm text-muted">Necesitas credenciales de Meta Developers</div>
                </div>
                <ArrowRight size={16} style={{ marginLeft: 'auto' }} />
              </div>
              <div className="onb-option" onClick={goNext}>
                <CheckCircle size={24} />
                <div>
                  <div style={{ fontWeight: 600 }}>Lo haré después</div>
                  <div className="text-sm text-muted">Ir al dashboard y configurar más tarde</div>
                </div>
                <ArrowRight size={16} style={{ marginLeft: 'auto' }} />
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="onb-section animate-in" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 80, marginBottom: 16 }}>🎉</div>
            <h2>¡Tu cuenta está lista!</h2>
            <p style={{ maxWidth: 400, margin: '0 auto 32px' }}>
              Bienvenido a MIA. Ahora puedes gestionar las conversaciones de tu negocio con inteligencia artificial.
            </p>
            <button className="btn btn-primary btn-lg" onClick={goNext}>
              Ir al Dashboard <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
