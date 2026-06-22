// layouts/AuthLayout.jsx — Layout para páginas de login/registro
import { Outlet } from 'react-router-dom';
import './AuthLayout.css';

export default function AuthLayout() {
  return (
    <div className="auth-layout">
      {/* Fondo con gradiente animado */}
      <div className="auth-bg">
        <div className="auth-bg-orb orb-1" />
        <div className="auth-bg-orb orb-2" />
        <div className="auth-bg-grid" />
      </div>

      <div className="auth-container">
        {/* Logo */}
        <div className="auth-logo">
          <span className="auth-logo-icon">🤖</span>
          <span className="auth-logo-text gradient-text">MIA</span>
        </div>

        {/* Contenido de la página */}
        <Outlet />

        <p className="auth-footer">
          Motor de Inteligencia Artificial para Atención al Cliente
        </p>
      </div>
    </div>
  );
}
