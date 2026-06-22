// pages/auth/RegisterPage.jsx
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';

const INDUSTRIES = [
  'Restaurante / Comida', 'Clínica / Salud', 'Inmobiliaria', 'Tienda / Retail',
  'Salón de belleza / Spa', 'Educación', 'Servicios profesionales', 'Otro',
];

export default function RegisterPage() {
  const { register } = useAuthStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    businessName: '', ownerName: '', email: '', password: '', industry: '',
  });
  const [loading, setLoading] = useState(false);

  const update = (key, value) => setForm(f => ({ ...f, [key]: value }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (form.password.length < 8) {
      toast.error('La contraseña debe tener al menos 8 caracteres');
      return;
    }
    setLoading(true);
    try {
      await register(form);
      toast.success('¡Cuenta creada! Te damos la bienvenida a MIA 🎉');
      navigate('/onboarding');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al crear la cuenta');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card animate-in">
      <h1 className="auth-card-title">Registra tu negocio</h1>
      <p className="auth-card-subtitle">Empieza gratis. Tu bot estará activo en 10 minutos.</p>

      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="auth-form-row">
          <div>
            <label className="label">Nombre del negocio</label>
            <input
              className="input" type="text" placeholder="Pizzería Roma"
              value={form.businessName} onChange={e => update('businessName', e.target.value)}
              required
            />
          </div>
          <div>
            <label className="label">Tu nombre</label>
            <input
              className="input" type="text" placeholder="Carlos López"
              value={form.ownerName} onChange={e => update('ownerName', e.target.value)}
              required
            />
          </div>
        </div>

        <div>
          <label className="label">Correo electrónico</label>
          <input
            className="input" type="email" placeholder="contacto@negocio.com"
            value={form.email} onChange={e => update('email', e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">Contraseña</label>
          <input
            className="input" type="password" placeholder="Mínimo 8 caracteres"
            value={form.password} onChange={e => update('password', e.target.value)}
            required
          />
        </div>

        <div>
          <label className="label">Industria (opcional)</label>
          <select
            className="input"
            value={form.industry}
            onChange={e => update('industry', e.target.value)}
            style={{ cursor: 'pointer' }}
          >
            <option value="">Selecciona tu industria...</option>
            {INDUSTRIES.map(i => <option key={i} value={i}>{i}</option>)}
          </select>
        </div>

        <button
          type="submit"
          className="btn btn-primary w-full"
          disabled={loading}
          style={{ marginTop: '8px', justifyContent: 'center' }}
        >
          {loading && <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />}
          {loading ? 'Creando cuenta...' : 'Crear cuenta gratis'}
        </button>
      </form>

      <p className="auth-link" style={{ marginTop: '20px' }}>
        ¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link>
      </p>
    </div>
  );
}
