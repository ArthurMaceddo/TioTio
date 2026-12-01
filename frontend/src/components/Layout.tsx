import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogoTioTio } from './Icons';
import { apiFetch } from '../services/api';
import { Notificacao } from '../types';

export const Layout: React.FC = () => {
  const { motorista, logout } = useAuth();
  const [naoLidas, setNaoLidas] = useState(0);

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

  const iniciais = (motorista?.nome || 'MT')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const menu = [
    { to: '/', label: 'Início' },
    { to: '/veiculos', label: 'Veículos' },
    { to: '/alunos', label: 'Alunos' },
    { to: '/responsaveis', label: 'Responsáveis' },
    { to: '/contratos', label: 'Contratos' },
    { to: '/escolas', label: 'Escolas' },
    { to: '/rotas', label: 'Rotas' },
    { to: '/gastos', label: 'Gastos' },
    { to: '/notificacoes', label: 'Notificações', badge: naoLidas },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <LogoTioTio subtitle />
        </div>

        <div className="sidebar-section-title">PRINCIPAL</div>

        <nav className="sidebar-nav">
          {menu.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <span className="nav-item-left">{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="nav-badge">{item.badge}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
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
              color: 'rgba(255,255,255,0.75)',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            Sair
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
};
