import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Responsavel } from '../types';
import { formatCpf, formatTelefone } from '../utils/formatters';
import { IconGuardian } from '../components/Icons';

export const Responsaveis: React.FC = () => {
  const [lista, setLista] = useState<Responsavel[]>([]);
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; msg: string } | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function carregar() {
    setLista(await apiFetch<Responsavel[]>('/responsaveis'));
  }

  useEffect(() => {
    carregar();
    return () => {
      if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    };
  }, []);

  function mostrarFeedback(tipo: 'sucesso' | 'erro', msg: string) {
    setFeedback({ tipo, msg });
    if (feedbackTimer.current) clearTimeout(feedbackTimer.current);
    feedbackTimer.current = setTimeout(() => setFeedback(null), 5000);
  }

  async function handleExcluir(resp: Responsavel) {
    if (!window.confirm(`Tem certeza que deseja excluir o responsável "${resp.nome}"?`)) return;
    try {
      await apiFetch(`/responsaveis/${resp.id}`, { method: 'DELETE' });
      mostrarFeedback('sucesso', `Responsável "${resp.nome}" excluído com sucesso.`);
      carregar();
    } catch (err: any) {
      mostrarFeedback('erro', err?.message || 'Erro ao excluir responsável.');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Responsáveis Contratantes</h1>
          <p className="page-subtitle">Pais e responsáveis financeiros ou contatos de emergência.</p>
        </div>
        <Link to="/responsaveis/novo" className="btn btn-primary">
          + Novo responsável
        </Link>
      </div>

      {feedback && (
        <div
          className={feedback.tipo === 'sucesso' ? 'alert-info' : 'alert-error'}
          style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, lineHeight: 1, padding: '0 4px', color: 'inherit' }}
          >
            ×
          </button>
        </div>
      )}

      <div className="card table-container">
        {lista.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <IconGuardian size={24} />
            </div>
            <div className="empty-state-title">Nenhum responsável cadastrado</div>
            <div className="empty-state-desc">
              Cadastre os pais e responsáveis financeiros para vincular aos alunos e gerar contratos.
            </div>
            <Link to="/responsaveis/novo" className="btn btn-primary">
              + Novo responsável
            </Link>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>CPF</th>
                <th>Telefone</th>
                <th>E-mail</th>
                <th>Alunos vinculados</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.nome}</strong></td>
                  <td>{formatCpf(r.cpf)}</td>
                  <td>{formatTelefone(r.telefone)}</td>
                  <td>{r.email || '—'}</td>
                  <td>
                    {r.alunos && r.alunos.length > 0 ? (
                      r.alunos.map((a) => (
                        <span key={a.aluno.id} className="badge badge-blue" style={{ marginRight: 6 }}>
                          {a.aluno.nome} ({a.tipoResponsabilidade})
                        </span>
                      ))
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 8 }}>
                      <Link to={`/responsaveis/${r.id}/editar`} className="btn btn-secondary btn-sm">
                        Editar
                      </Link>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleExcluir(r)}
                      >
                        Excluir
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
