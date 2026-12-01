import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Escola } from '../types';
import { IconEdit, IconSchool, IconTrash } from '../components/Icons';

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
          <div className="empty-state">
            <div className="empty-state-icon">
              <IconSchool size={24} />
            </div>
            <div className="empty-state-title">Nenhuma escola cadastrada</div>
            <div className="empty-state-desc">
              Cadastre as instituições de ensino atendidas para vincular alunos e organizar horários.
            </div>
            <Link to="/escolas/novo" className="btn btn-primary">
              + Nova escola
            </Link>
          </div>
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
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Link
                          to={`/escolas/${esc.id}/editar`}
                          title="Editar escola"
                          aria-label={`Editar escola ${esc.nome}`}
                          className="icon-btn"
                        >
                          <IconEdit size={16} />
                        </Link>
                        <button
                          type="button"
                          title={alunosCount > 0 ? 'Escola possui alunos vinculados' : 'Excluir escola'}
                          aria-label={`Excluir escola ${esc.nome}`}
                          onClick={() => handleExcluir(esc)}
                          className={`icon-btn icon-btn-danger ${alunosCount > 0 ? 'is-disabled' : ''}`}
                        >
                          <IconTrash size={16} />
                        </button>
                      </div>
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
