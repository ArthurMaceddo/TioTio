import React, { useEffect, useState } from 'react';
import { apiFetch } from '../services/api';
import { Notificacao } from '../types';

export const Notificacoes: React.FC = () => {
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [permissaoBrowser, setPermissaoBrowser] = useState<string>(
    'Notification' in window ? Notification.permission : 'unsupported'
  );

  async function carregar() {
    setNotificacoes(await apiFetch<Notificacao[]>('/notificacoes'));
  }

  useEffect(() => {
    carregar();
  }, []);

  async function ativarNotificacoesNavegador() {
    if (!('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setPermissaoBrowser(perm);
    if (perm === 'granted') {
      new Notification('TioTio', { body: 'Alertas no navegador ativados com sucesso!' });
    }
  }

  async function marcarLida(id: number) {
    await apiFetch(`/notificacoes/${id}/ler`, { method: 'PATCH' });
    carregar();
  }

  async function marcarTodas() {
    await apiFetch('/notificacoes/ler-todas', { method: 'PATCH' });
    carregar();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Notificações e Alertas</h1>
          <p className="page-subtitle">Vencimentos de IPVA, licenciamento, vistoria, troca de óleo, CNH e pendências.</p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {permissaoBrowser !== 'granted' && permissaoBrowser !== 'unsupported' && (
            <button className="btn btn-outline-amber" onClick={ativarNotificacoesNavegador}>
              Ativar alertas no navegador
            </button>
          )}
          <button className="btn btn-secondary" onClick={marcarTodas}>
            Marcar todas como lidas
          </button>
        </div>
      </div>

      <div className="card">
        {notificacoes.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>Nenhuma notificação registrada.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {notificacoes.map((n) => (
              <div
                key={n.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)',
                  background: n.status === 'nao_lida' ? 'var(--amber-soft)' : 'var(--surface)',
                }}
              >
                <div>
                  <span className="badge badge-amber" style={{ marginRight: 10, textTransform: 'uppercase' }}>
                    {n.tipo}
                  </span>
                  <strong style={{ fontSize: 14 }}>{n.mensagem}</strong>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    Gerada em {new Date(n.dataCriacao).toLocaleDateString('pt-BR')}
                  </div>
                </div>

                {n.status === 'nao_lida' ? (
                  <button className="btn btn-secondary btn-sm" onClick={() => marcarLida(n.id)}>
                    Marcar lida
                  </button>
                ) : (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Lida</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
