import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Aluno, Responsavel } from '../types';
import { IconUsers } from '../components/Icons';

export const Alunos: React.FC = () => {
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [vinculo, setVinculo] = useState({ alunoId: 0, responsavelId: '', tipoResponsabilidade: 'Financeiro' });
  const [erro, setErro] = useState('');

  async function carregar() {
    const [a, r] = await Promise.all([
      apiFetch<Aluno[]>('/alunos'),
      apiFetch<Responsavel[]>('/responsaveis'),
    ]);
    setAlunos(a);
    setResponsaveis(r);
  }

  useEffect(() => {
    carregar();
  }, []);

  async function handleVincular(e: React.FormEvent) {
    e.preventDefault();
    if (!vinculo.alunoId || !vinculo.responsavelId) return;
    setErro('');
    try {
      await apiFetch(`/alunos/${vinculo.alunoId}/responsaveis`, {
        method: 'POST',
        body: JSON.stringify({
          responsavelId: Number(vinculo.responsavelId),
          tipoResponsabilidade: vinculo.tipoResponsabilidade,
        }),
      });
      setVinculo({ alunoId: 0, responsavelId: '', tipoResponsabilidade: 'Financeiro' });
      carregar();
    } catch (err: any) {
      setErro(err.message);
    }
  }

  async function alternarStatus(aluno: Aluno) {
    await apiFetch(`/alunos/${aluno.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        nome: aluno.nome,
        dataNascimento: aluno.dataNascimento,
        endereco: aluno.endereco,
        escolaId: aluno.escolaId,
        status: aluno.status === 'ativo' ? 'inativo' : 'ativo',
      }),
    });
    carregar();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Alunos</h1>
          <p className="page-subtitle">Cadastre estudantes, vincule escolas e associe responsáveis.</p>
        </div>
        <Link to="/alunos/novo" className="btn btn-primary">
          + Novo aluno
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      {vinculo.alunoId > 0 && (
        <form className="card" onSubmit={handleVincular} style={{ marginBottom: 20, borderColor: 'var(--royal-blue)' }}>
          <h3 style={{ fontSize: 15, marginBottom: 12 }}>Vincular Responsável ao Aluno</h3>
          <div className="grid-3">
            <select
              className="input-plain"
              value={vinculo.responsavelId}
              onChange={(e) => setVinculo({ ...vinculo, responsavelId: e.target.value })}
              required
            >
              <option value="">Selecione o responsável</option>
              {responsaveis.map((r) => (
                <option key={r.id} value={r.id}>{r.nome} ({r.telefone})</option>
              ))}
            </select>

            <div>
              <input
                list="tipos-responsabilidade"
                className="input-plain"
                placeholder="Tipo de responsabilidade"
                value={vinculo.tipoResponsabilidade}
                onChange={(e) => setVinculo({ ...vinculo, tipoResponsabilidade: e.target.value })}
                required
              />
              <datalist id="tipos-responsabilidade">
                <option value="Financeiro" />
                <option value="Responsável legal" />
                <option value="Contato de emergência" />
                <option value="Outro" />
              </datalist>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="submit" className="btn btn-primary">Salvar vínculo</button>
              <button type="button" className="btn btn-secondary" onClick={() => setVinculo({ ...vinculo, alunoId: 0 })}>
                Fechar
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="card table-container">
        {alunos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <IconUsers size={24} />
            </div>
            <div className="empty-state-title">Nenhum aluno cadastrado</div>
            <div className="empty-state-desc">
              Cadastre os estudantes atendidos pela van e vincule suas respectivas escolas e responsáveis.
            </div>
            <Link to="/alunos/novo" className="btn btn-primary">
              + Novo aluno
            </Link>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Escola</th>
                <th>Endereço</th>
                <th>Responsáveis</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {alunos.map((a) => (
                <tr key={a.id}>
                  <td><strong>{a.nome}</strong></td>
                  <td>{a.escola?.nome}</td>
                  <td>{a.endereco}</td>
                  <td>
                    {a.responsaveis?.map((r) => (
                      <div key={r.responsavelId} style={{ fontSize: 12, marginBottom: 2 }}>
                        {r.responsavel.nome} <span className="badge badge-blue">{r.tipoResponsabilidade}</span>
                      </div>
                    ))}
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ marginTop: 4 }}
                      onClick={() => setVinculo({ alunoId: a.id, responsavelId: '', tipoResponsabilidade: 'Financeiro' })}
                    >
                      + Responsável
                    </button>
                  </td>
                  <td>
                    <span className={`badge ${a.status === 'ativo' ? 'badge-green' : 'badge-red'}`}>
                      {a.status === 'ativo' ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => alternarStatus(a)}>
                      {a.status === 'ativo' ? 'Inativar' : 'Ativar'}
                    </button>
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
