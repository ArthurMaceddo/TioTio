import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Escola } from '../types';

export const Escolas: React.FC = () => {
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; msg: string } | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function carregar() {
    setEscolas(await apiFetch<Escola[]>('/escolas'));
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
    feedbackTimer.current = setTimeout(() => setFeedback(null), 4000);
  }

  async function handleExcluir(esc: Escola) {
    const alunosCount = esc._count?.alunos ?? 0;
    if (alunosCount > 0) {
      mostrarFeedback(
        'erro',
        `Não é possível excluir "${esc.nome}" pois existem ${alunosCount} aluno(s) vinculado(s). Transfira ou remova os alunos antes de excluir.`,
      );
      return;
    }
    if (!window.confirm(`Tem certeza que deseja excluir a escola "${esc.nome}"?`)) return;
    try {
      await apiFetch(`/escolas/${esc.id}`, { method: 'DELETE' });
      mostrarFeedback('sucesso', `Escola "${esc.nome}" excluída com sucesso.`);
      carregar();
    } catch (err: any) {
      mostrarFeedback('erro', err?.message || 'Erro ao excluir escola.');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Escolas</h1>
          <p className="page-subtitle">Instituições de ensino atendidas, endereços e horários.</p>
        </div>
        <Link to="/escolas/novo" className="btn btn-primary">
          + Nova escola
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
        {escolas.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>Nenhuma escola cadastrada ainda.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Escola</th>
                <th>Endereço</th>
                <th>Horários</th>
                <th>Turnos</th>
                <th>Alunos</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {escolas.map((esc) => {
                const alunosCount = esc._count?.alunos ?? 0;
                return (
                  <tr key={esc.id}>
                    <td><strong>{esc.nome}</strong></td>
                    <td>{esc.logradouro}, {esc.numero} — {esc.bairro}, {esc.cidade}/{esc.uf}</td>
                    <td>{esc.horarioEntrada} às {esc.horarioSaida}</td>
                    <td>{esc.turnosAtendidos.join(', ') || '—'}</td>
                    <td><span className="badge badge-blue">{alunosCount}</span></td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <Link
                        to={`/escolas/${esc.id}/editar`}
                        title="Editar escola"
                        style={{
                          display: 'inline-block',
                          padding: '6px 8px',
                          borderRadius: 'var(--radius-md, 6px)',
                          color: 'var(--text-muted, #64748b)',
                          transition: 'color 0.15s, background 0.15s',
                          fontSize: 16,
                        }}
                      >
                        ✏️
                      </Link>
                      <button
                        type="button"
                        title={alunosCount > 0 ? 'Escola possui alunos vinculados' : 'Excluir escola'}
                        onClick={() => handleExcluir(esc)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: alunosCount > 0 ? 'not-allowed' : 'pointer',
                          padding: '6px 8px',
                          borderRadius: 'var(--radius-md, 6px)',
                          color: 'var(--text-muted, #64748b)',
                          transition: 'color 0.15s, background 0.15s',
                          fontSize: 16,
                          opacity: alunosCount > 0 ? 0.5 : 1,
                        }}
                        onMouseEnter={(e) => {
                          if (alunosCount === 0) {
                            e.currentTarget.style.color = '#dc2626';
                            e.currentTarget.style.background = 'rgba(220,38,38,0.08)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = 'var(--text-muted, #64748b)';
                          e.currentTarget.style.background = 'none';
                        }}
                      >
                        🗑️
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
