import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  IconBell,
  IconClose,
  IconFileText,
  IconGuardian,
  IconHome,
  IconLogout,
  IconMenu,
  IconMoon,
  IconMoreHorizontal,
  IconRoute,
  IconSchool,
  IconSun,
  IconUsers,
  IconVan,
  IconWallet,
  LogoTioTio,
} from './Icons';
import { apiFetch } from '../services/api';
import { Notificacao } from '../types';

export const Layout: React.FC = () => {
  const { motorista, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [naoLidas, setNaoLidas] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    apiFetch<Notificacao[]>('/notificacoes')
      .then((lista) => {
        const pendentes = lista.filter((n) => n.status === 'nao_lida');
        setNaoLidas(pendentes.length);
        if ('Notification' in window && Notification.permission === 'granted' && pendentes.length > 0) {
          new Notification('TioTio — Alertas Pendentes', {
            body: `Você possui ${pendentes.length} alerta(s) de vencimento ou pendência.`,
          });
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [location.pathname]);

  const iniciais = (motorista?.nome || 'MT')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const menu = [
    { to: '/', label: 'Início', icon: <IconHome size={18} /> },
    { to: '/veiculos', label: 'Veículos', icon: <IconVan size={18} /> },
    { to: '/alunos', label: 'Alunos', icon: <IconUsers size={18} /> },
    { to: '/responsaveis', label: 'Responsáveis', icon: <IconGuardian size={18} /> },
    { to: '/contratos', label: 'Contratos', icon: <IconFileText size={18} /> },
    { to: '/escolas', label: 'Escolas', icon: <IconSchool size={18} /> },
    { to: '/rotas', label: 'Rotas', icon: <IconRoute size={18} /> },
    { to: '/gastos', label: 'Gastos', icon: <IconWallet size={18} /> },
    { to: '/notificacoes', label: 'Notificações', badge: naoLidas, icon: <IconBell size={18} /> },
  ];

  const isDark = theme === 'dark';

  const renderNavLinks = (onNavigate?: () => void) =>
    menu.map((item) => (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        onClick={onNavigate}
        className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
      >
        <span className="nav-item-left">
          {item.icon}
          <span>{item.label}</span>
        </span>
        {typeof item.badge === 'number' && item.badge > 0 && (
          <span className="nav-badge">{item.badge}</span>
        )}
      </NavLink>
    ));

  const renderSidebarFooter = () => (
    <div className="sidebar-footer">
      <button
        type="button"
        className="theme-toggle-btn"
        onClick={toggleTheme}
        aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
      >
        {isDark ? <IconSun size={16} /> : <IconMoon size={16} />}
        <span>{isDark ? 'Modo claro' : 'Modo escuro'}</span>
      </button>

      <div className="sidebar-profile-row">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, overflow: 'hidden' }}>
          <div className="avatar-circle">{iniciais}</div>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
              {motorista?.nome}
            </div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)' }}>Motorista escolar</div>
          </div>
        </div>
        <button
          onClick={logout}
          title="Sair"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'rgba(255,255,255,0.8)',
            cursor: 'pointer',
            fontSize: 12,
            fontWeight: 600,
            padding: '6px 8px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5,
            flexShrink: 0,
          }}
        >
          <IconLogout size={15} />
          <span>Sair</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <LogoTioTio subtitle />
        </div>

        <div className="sidebar-section-title">PRINCIPAL</div>

        <nav className="sidebar-nav">{renderNavLinks()}</nav>

        {renderSidebarFooter()}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <aside className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-drawer-header">
              <LogoTioTio subtitle compact />
              <button
                type="button"
                className="mobile-icon-btn"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar menu"
              >
                <IconClose size={20} />
              </button>
            </div>

            <div className="sidebar-section-title">NAVEGAÇÃO</div>
            <nav className="sidebar-nav" style={{ marginBottom: 16 }}>
              {renderNavLinks(() => setDrawerOpen(false))}
            </nav>

            {renderSidebarFooter()}
          </aside>
        </div>
      )}

      {/* Main Content Area + Mobile Top Header */}
      <div className="main-wrapper">
        <header className="mobile-header">
          <Link to="/" style={{ display: 'inline-flex', alignItems: 'center' }}>
            <LogoTioTio compact />
          </Link>

          <div className="mobile-header-actions">
            <button
              type="button"
              className="mobile-icon-btn"
              onClick={toggleTheme}
              aria-label={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
              title={isDark ? 'Modo claro' : 'Modo escuro'}
            >
              {isDark ? <IconSun size={18} /> : <IconMoon size={18} />}
            </button>

            <Link
              to="/notificacoes"
              className="mobile-icon-btn"
              aria-label="Notificações"
              title="Notificações"
            >
              <IconBell size={18} />
              {naoLidas > 0 && <span className="mobile-icon-badge">{naoLidas}</span>}
            </Link>

            <button
              type="button"
              className="mobile-icon-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir menu"
              title="Menu"
            >
              <IconMenu size={20} />
            </button>
          </div>
        </header>

        <main className="main-content">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Atalhos principais">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
        >
          <IconHome size={18} />
          <span>Início</span>
        </NavLink>
        <NavLink
          to="/rotas"
          className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
        >
          <IconRoute size={18} />
          <span>Rotas</span>
        </NavLink>
        <NavLink
          to="/alunos"
          className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
        >
          <IconUsers size={18} />
          <span>Alunos</span>
        </NavLink>
        <NavLink
          to="/contratos"
          className={({ isActive }) => `mobile-bottom-item ${isActive ? 'active' : ''}`}
        >
          <IconFileText size={18} />
          <span>Contratos</span>
        </NavLink>
        <button
          type="button"
          className={`mobile-bottom-item ${drawerOpen ? 'active' : ''}`}
          onClick={() => setDrawerOpen(true)}
          aria-label="Abrir mais opções"
        >
          <IconMoreHorizontal size={18} />
          <span>Mais</span>
        </button>
      </nav>
    </div>
  );
};
