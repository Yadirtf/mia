// layouts/DashboardLayout.jsx — Layout principal con sidebar y topbar
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import {
  LayoutDashboard, MessageSquare, BookOpen, Settings,
  Headphones, LogOut, Bell, Zap, Users
} from 'lucide-react';
import './DashboardLayout.css';

const navItems = [
  { to: '/dashboard',      icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/conversations',  icon: MessageSquare,   label: 'Conversaciones', badge: null },
  { to: '/livechat',       icon: Headphones,      label: 'Live Chat' },
  { to: '/knowledge',      icon: BookOpen,        label: 'Base de Conocimiento' },
  { to: '/settings',       icon: Settings,        label: 'Configuración' },
];

export default function DashboardLayout() {
  const { user, tenant, logout } = useAuthStore();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const initials = user?.name
    ?.split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || '?';

  return (
    <div className="layout">
      {/* ─── Sidebar ─────────────────────────────── */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">🤖</div>
          <div>
            <div className="sidebar-title">MIA</div>
            <div className="sidebar-subtitle">IA para WhatsApp</div>
          </div>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">Principal</div>
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <item.icon size={18} />
              <span>{item.label}</span>
              {item.badge && <span className="nav-badge">{item.badge}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-card" onClick={handleLogout} title="Cerrar sesión">
            <div className="avatar">{initials}</div>
            <div className="user-info">
              <div className="user-name">{user?.name}</div>
              <div className="user-role">{user?.role?.toLowerCase()}</div>
            </div>
            <LogOut size={15} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          </div>
        </div>
      </aside>

      {/* ─── Main Area ───────────────────────────── */}
      <div className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <div className="tenant-badge">
              <Zap size={12} />
              {tenant?.name}
            </div>
          </div>
          <div className="topbar-right">
            <button className="btn btn-ghost btn-icon" title="Notificaciones">
              <Bell size={18} />
            </button>
          </div>
        </header>

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
