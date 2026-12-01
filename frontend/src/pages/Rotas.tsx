import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Aluno, Rota } from '../types';

export const Rotas: React.FC = () => {
  const [rotas, setRotas] = useState<Rota[]>([]);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [alocacao, setAlocacao] = useState<Record<number, { alunoId: string; ordemEmbarque: string; horarioEmbarqueEstimado: string; enderecoEmbarque: string }>>({});
  const [erro, setErro] = useState('');

  async function carregar() {
    const [r, a] = await Promise.all([
      apiFetch<Rota[]>('/rotas'),
      apiFetch<Aluno[]>('/alunos'),
    ]);
    setRotas(r);
    setAlunos(a.filter((al) => al.status === 'ativo'));
  }

  useEffect(() => {
    carregar();
  }, []);

  async function handleAlocarAluno(rota: Rota) {
    setErro('');
    const dados = alocacao[rota.id];
    if (!dados?.alunoId) return;
    const alunoObj = alunos.find((a) => a.id === Number(dados.alunoId));

    try {
      await apiFetch(`/rotas/${rota.id}/alunos`, {
        method: 'POST',
        body: JSON.stringify({
          alunoId: Number(dados.alunoId),
          ordemEmbarque: Number(dados.ordemEmbarque || rota.alunos.length + 1),
          horarioEmbarqueEstimado: dados.horarioEmbarqueEstimado || '06:30',
          enderecoEmbarque: dados.enderecoEmbarque || alunoObj?.endereco || '',
        }),
      });
      setAlocacao((prev) => ({
        ...prev,
        [rota.id]: { alunoId: '', ordemEmbarque: '', horarioEmbarqueEstimado: '', enderecoEmbarque: '' },
      }));
      carregar();
    } catch (err: any) {
      setErro(err.message);
    }
  }

  async function removerAluno(rotaId: number, alunoId: number) {
    await apiFetch(`/rotas/${rotaId}/alunos/${alunoId}`, { method: 'DELETE' });
    carregar();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Rotas e Embarque</h1>
          <p className="page-subtitle">Organize trajetos, ordem de embarque e ocupação dos veículos.</p>
        </div>
        <Link to="/rotas/novo" className="btn btn-primary">
          + Nova rota
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      {rotas.length === 0 ? (
        <div className="card" style={{ color: 'var(--text-muted)' }}>
          Nenhuma rota cadastrada ainda.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {rotas.map((r) => {
            const itemForm = alocacao[r.id] || { alunoId: '', ordemEmbarque: '', horarioEmbarqueEstimado: '', enderecoEmbarque: '' };
            return (
              <div key={r.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                  <div>
                    <h2 style={{ fontSize: 18 }}>{r.nome}</h2>
                    <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      Turno: {r.turno} • Veículo: {r.van.modelo} ({r.van.placa}) • {r.kmEstimado} km
                    </span>
                  </div>
                  <span className={`badge ${r.alunos.length >= r.van.quantidadeLugares ? 'badge-red' : 'badge-blue'}`}>
                    Ocupação: {r.alunos.length} / {r.van.quantidadeLugares} lugares
                  </span>
                </div>

                <div className="grid-4" style={{ marginBottom: 14 }}>
                  <select
                    className="input-plain"
                    value={itemForm.alunoId}
                    onChange={(e) => {
                      const al = alunos.find((x) => x.id === Number(e.target.value));
                      setAlocacao({
                        ...alocacao,
                        [r.id]: { ...itemForm, alunoId: e.target.value, enderecoEmbarque: al?.endereco || '' },
                      });
                    }}
                  >
                    <option value="">Adicionar aluno à rota...</option>
                    {alunos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                  </select>
                  <input
                    type="number"
                    className="input-plain"
                    placeholder={`Ordem (ex.: ${r.alunos.length + 1})`}
                    value={itemForm.ordemEmbarque}
                    onChange={(e) => setAlocacao({ ...alocacao, [r.id]: { ...itemForm, ordemEmbarque: e.target.value } })}
                  />
                  <input
                    type="time"
                    className="input-plain"
                    value={itemForm.horarioEmbarqueEstimado}
                    onChange={(e) => setAlocacao({ ...alocacao, [r.id]: { ...itemForm, horarioEmbarqueEstimado: e.target.value } })}
                  />
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => handleAlocarAluno(r)}>
                    + Incluir na rota
                  </button>
                </div>

                {r.alunos.length > 0 && (
                  <table>
                    <thead>
                      <tr>
                        <th>Ordem</th>
                        <th>Aluno</th>
                        <th>Horário</th>
                        <th>Endereço de embarque</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.alunos.map((ar) => (
                        <tr key={ar.alunoId}>
                          <td><strong>#{ar.ordemEmbarque}</strong></td>
                          <td>{ar.aluno.nome}</td>
                          <td>{ar.horarioEmbarqueEstimado}</td>
                          <td>{ar.enderecoEmbarque}</td>
                          <td>
                            <button className="btn btn-danger btn-sm" onClick={() => removerAluno(r.id, ar.alunoId)}>
                              Remover
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
