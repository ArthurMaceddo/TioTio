import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Aluno, Escola, ParadaRota, Rota } from '../types';
import { IconArrowDown, IconArrowUp, IconRoute } from '../components/Icons';

interface AlunoStopDraft {
  alunoId: string;
  ordem: string;
  horarioEstimado: string;
  endereco: string;
}

interface EscolaStopDraft {
  escolaId: string;
  tipo: 'desembarque_escola' | 'embarque_escola';
  ordem: string;
  horarioEstimado: string;
}

export const Rotas: React.FC = () => {
  const [rotas, setRotas] = useState<Rota[]>([]);
  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [modoAcao, setModoAcao] = useState<Record<number, 'aluno' | 'escola'>>({});
  const [alunoForms, setAlunoForms] = useState<Record<number, AlunoStopDraft>>({});
  const [escolaForms, setEscolaForms] = useState<Record<number, EscolaStopDraft>>({});
  const [erro, setErro] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function carregar() {
    const [r, a, e] = await Promise.all([
      apiFetch<Rota[]>('/rotas'),
      apiFetch<Aluno[]>('/alunos'),
      apiFetch<Escola[]>('/escolas'),
    ]);
    setRotas(r);
    setAlunos(a.filter((al) => al.status === 'ativo'));
    setEscolas(e);
  }

  useEffect(() => {
    carregar();
  }, []);

  function getAlunoDraft(rota: Rota): AlunoStopDraft {
    return (
      alunoForms[rota.id] || {
        alunoId: '',
        ordem: String(rota.paradas.length + 1),
        horarioEstimado: '06:30',
        endereco: '',
      }
    );
  }

  function getEscolaDraft(rota: Rota): EscolaStopDraft {
    return (
      escolaForms[rota.id] || {
        escolaId: '',
        tipo: rota.sentido === 'Volta' ? 'embarque_escola' : 'desembarque_escola',
        ordem: String(rota.paradas.length + 1),
        horarioEstimado: '07:00',
      }
    );
  }

  async function handleAdicionarAluno(rota: Rota) {
    setErro('');
    const draft = getAlunoDraft(rota);
    if (!draft.alunoId) {
      setErro('Selecione um aluno para adicionar à rota.');
      return;
    }

    const alunoObj = alunos.find((a) => a.id === Number(draft.alunoId));
    const tipo = rota.sentido === 'Volta' ? 'desembarque_aluno' : 'embarque_aluno';

    try {
      setBusyKey(`add-aluno-${rota.id}`);
      await apiFetch(`/rotas/${rota.id}/paradas`, {
        method: 'POST',
        body: JSON.stringify({
          tipo,
          alunoId: Number(draft.alunoId),
          ordem: Number(draft.ordem || rota.paradas.length + 1),
          horarioEstimado: draft.horarioEstimado || '06:30',
          endereco: draft.endereco || alunoObj?.endereco || '',
        }),
      });
      setAlunoForms((prev) => ({
        ...prev,
        [rota.id]: {
          alunoId: '',
          ordem: String(rota.paradas.length + 2),
          horarioEstimado: '06:30',
          endereco: '',
        },
      }));
      await carregar();
    } catch (err: any) {
      setErro(err?.message || 'Erro ao adicionar aluno à rota.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAdicionarEscola(rota: Rota) {
    setErro('');
    const draft = getEscolaDraft(rota);
    if (!draft.escolaId) {
      setErro('Selecione uma escola para inserir a parada.');
      return;
    }

    try {
      setBusyKey(`add-escola-${rota.id}`);
      await apiFetch(`/rotas/${rota.id}/paradas`, {
        method: 'POST',
        body: JSON.stringify({
          tipo: draft.tipo,
          escolaId: Number(draft.escolaId),
          ordem: Number(draft.ordem || rota.paradas.length + 1),
          horarioEstimado: draft.horarioEstimado || '07:00',
        }),
      });
      setEscolaForms((prev) => ({
        ...prev,
        [rota.id]: {
          escolaId: '',
          tipo: rota.sentido === 'Volta' ? 'embarque_escola' : 'desembarque_escola',
          ordem: String(rota.paradas.length + 2),
          horarioEstimado: '07:00',
        },
      }));
      await carregar();
    } catch (err: any) {
      setErro(err?.message || 'Erro ao adicionar parada escolar.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleReordenar(rotaId: number, paradaId: number, direcao: 'up' | 'down') {
    setErro('');
    try {
      setBusyKey(`move-${paradaId}`);
      await apiFetch(`/rotas/${rotaId}/paradas/reordenar`, {
        method: 'PATCH',
        body: JSON.stringify({ paradaId, direcao }),
      });
      await carregar();
    } catch (err: any) {
      setErro(err?.message || 'Erro ao reordenar parada.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRemoverParada(rotaId: number, paradaId: number) {
    setErro('');
    try {
      setBusyKey(`del-${paradaId}`);
      await apiFetch(`/rotas/${rotaId}/paradas/${paradaId}`, { method: 'DELETE' });
      await carregar();
    } catch (err: any) {
      setErro(err?.message || 'Erro ao remover parada.');
    } finally {
      setBusyKey(null);
    }
  }

  function renderTimelineStop(rota: Rota, parada: ParadaRota, index: number) {
    const isSchoolStop =
      parada.tipo === 'desembarque_escola' || parada.tipo === 'embarque_escola';
    const isDropoffSchool = parada.tipo === 'desembarque_escola';
    const isFirst = index === 0;
    const isLast = index === rota.paradas.length - 1;
    const capacidade = rota.van.quantidadeLugares;
    const vagasLivres = Math.max(0, capacidade - parada.ocupacaoAposParada);

    return (
      <div
        key={parada.id}
        style={{
          display: 'flex',
          gap: 12,
          alignItems: 'stretch',
        }}
      >
        {/* Indicador lateral da linha do tempo */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: 34,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 12,
              fontWeight: 700,
              background: isSchoolStop ? 'var(--golden-amber)' : 'var(--royal-blue)',
              color: isSchoolStop ? '#172033' : '#FFFFFF',
              flexShrink: 0,
            }}
          >
            #{parada.ordem}
          </div>
          {!isLast && (
            <div
              style={{
                width: 2,
                flex: 1,
                minHeight: 16,
                background: 'var(--border)',
                margin: '4px 0',
              }}
            />
          )}
        </div>

        {/* Cartão da Parada */}
        <div
          style={{
            flex: 1,
            marginBottom: isLast ? 0 : 10,
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            border: isSchoolStop
              ? '1px solid var(--golden-amber)'
              : '1px solid var(--border)',
            background: isSchoolStop
              ? isDropoffSchool
                ? 'var(--amber-soft)'
                : 'var(--blue-soft)'
              : 'var(--bright-snow)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ minWidth: 200, flex: 1 }}>
            {isSchoolStop ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <span className={`badge ${isDropoffSchool ? 'badge-amber' : 'badge-blue'}`}>
                    {isDropoffSchool ? 'Desembarque Escolar' : 'Embarque Escolar'}
                  </span>
                  <strong style={{ fontSize: 15 }}>
                    {isDropoffSchool ? 'Desembarque na Escola' : 'Embarque na Escola'}{' '}
                    {parada.escola?.nome || 'Escola'}
                  </strong>
                </div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--prussian-blue)', marginBottom: 2 }}>
                  {isDropoffSchool
                    ? `-${parada.alunosMovimentados} aluno(s) desembarcaram • ${vagasLivres} / ${capacidade} lugares livres (${parada.ocupacaoAposParada} a bordo)`
                    : `+${parada.alunosMovimentados} aluno(s) embarcaram • ${parada.ocupacaoAposParada} / ${capacidade} lugares ocupados`}
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Horário: <strong>{parada.horarioEstimado}</strong> • {parada.endereco}
                </div>
              </>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                  <strong style={{ fontSize: 15 }}>{parada.aluno?.nome || 'Aluno'}</strong>
                  {parada.aluno?.escola?.nome && (
                    <span className="badge badge-blue">{parada.aluno.escola.nome}</span>
                  )}
                  <span className={`badge ${parada.tipo === 'embarque_aluno' ? 'badge-green' : 'badge-amber'}`}>
                    {parada.tipo === 'embarque_aluno' ? 'Embarque' : 'Desembarque'}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Horário: <strong>{parada.horarioEstimado}</strong> • {parada.endereco}
                </div>
              </>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span
              className={`badge ${
                parada.ocupacaoAposParada >= capacidade ? 'badge-red' : 'badge-blue'
              }`}
            >
              {parada.ocupacaoAposParada} / {capacidade} lugares
            </span>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={isFirst || busyKey !== null}
              onClick={() => handleReordenar(rota.id, parada.id, 'up')}
              title="Mover parada para cima"
              aria-label="Mover parada para cima"
            >
              <IconArrowUp size={15} />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={isLast || busyKey !== null}
              onClick={() => handleReordenar(rota.id, parada.id, 'down')}
              title="Mover parada para baixo"
              aria-label="Mover parada para baixo"
            >
              <IconArrowDown size={15} />
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={busyKey !== null}
              onClick={() => handleRemoverParada(rota.id, parada.id)}
            >
              Remover
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Rotas e Itinerários</h1>
          <p className="page-subtitle">
            Organize embarques de alunos, desembarques intermediários em escolas e ocupação dinâmica dos veículos.
          </p>
        </div>
        <Link to="/rotas/novo" className="btn btn-primary">
          + Nova rota
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      {rotas.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">
              <IconRoute size={24} />
            </div>
            <div className="empty-state-title">Nenhuma rota cadastrada</div>
            <div className="empty-state-desc">
              Monte itinerários com embarque de alunos e paradas intermediárias em escolas com controle de vagas.
            </div>
            <Link to="/rotas/novo" className="btn btn-primary">
              + Nova rota
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {rotas.map((r) => {
            const tab = modoAcao[r.id] || 'aluno';
            const alunoDraft = getAlunoDraft(r);
            const escolaDraft = getEscolaDraft(r);

            const escolasDosAlunosIds = new Set(
              r.paradas
                .map((p) => p.aluno?.escolaId ?? p.aluno?.escola?.id)
                .filter((id): id is number => Boolean(id)),
            );
            const escolasDaRota = escolas.filter((e) => escolasDosAlunosIds.has(e.id));
            const outrasEscolas = escolas.filter((e) => !escolasDosAlunosIds.has(e.id));

            return (
              <div key={r.id} className="card">
                {/* Cabeçalho da Rota */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: 18 }}>{r.nome}</h2>
                      <span className="badge badge-amber">
                        {r.sentido === 'Volta' ? 'Volta: Escola → Casa' : 'Ida: Casa → Escola'}
                      </span>
                    </div>
                    <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      Turno: {r.turno} • Veículo: {r.van.modelo} ({r.van.placa}) • {r.kmEstimado} km
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className={`badge ${r.ocupacaoPico >= r.van.quantidadeLugares ? 'badge-red' : 'badge-blue'}`}>
                      Pico: {r.ocupacaoPico} / {r.van.quantidadeLugares} lugares
                    </span>
                    <span className="badge badge-green">
                      Total na linha: {r.totalAlunosUnicos} {r.totalAlunosUnicos === 1 ? 'aluno' : 'alunos'}
                    </span>
                  </div>
                </div>

                {/* Barra de Ação: Adicionar Aluno ou Parada na Escola */}
                <div
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: 14,
                    marginBottom: 18,
                    background: 'var(--bright-snow)',
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${tab === 'aluno' ? 'btn-blue' : 'btn-secondary'}`}
                      onClick={() => setModoAcao({ ...modoAcao, [r.id]: 'aluno' })}
                    >
                      + Adicionar Aluno
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${tab === 'escola' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => setModoAcao({ ...modoAcao, [r.id]: 'escola' })}
                    >
                      + Parada na Escola (Embarque/Desembarque)
                    </button>
                  </div>

                  {tab === 'aluno' ? (
                    <div className="grid-4" style={{ alignItems: 'end' }}>
                      <div className="form-group">
                        <label className="form-label">Aluno</label>
                        <select
                          className="input-plain"
                          value={alunoDraft.alunoId}
                          onChange={(e) => {
                            const al = alunos.find((x) => x.id === Number(e.target.value));
                            setAlunoForms({
                              ...alunoForms,
                              [r.id]: {
                                ...alunoDraft,
                                alunoId: e.target.value,
                                endereco: al?.endereco || '',
                              },
                            });
                          }}
                        >
                          <option value="">Selecione o aluno...</option>
                          {alunos.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.nome}{a.escola ? ` (${a.escola.nome})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Posição / Ordem</label>
                        <input
                          type="number"
                          min={1}
                          max={r.paradas.length + 1}
                          className="input-plain"
                          value={alunoDraft.ordem}
                          onChange={(e) =>
                            setAlunoForms({
                              ...alunoForms,
                              [r.id]: { ...alunoDraft, ordem: e.target.value },
                            })
                          }
                        />
                      </div>

                      <div className="form-group">
                        <label className="form-label">Horário</label>
                        <input
                          type="time"
                          className="input-plain"
                          value={alunoDraft.horarioEstimado}
                          onChange={(e) =>
                            setAlunoForms({
                              ...alunoForms,
                              [r.id]: { ...alunoDraft, horarioEstimado: e.target.value },
                            })
                          }
                        />
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busyKey !== null}
                        onClick={() => handleAdicionarAluno(r)}
                      >
                        {busyKey === `add-aluno-${r.id}` ? 'Inserindo...' : '+ Inserir aluno'}
                      </button>

                      {alunoDraft.alunoId && (
                        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                          <label className="form-label">Endereço da parada</label>
                          <input
                            className="input-plain"
                            placeholder="Endereço de embarque/desembarque do aluno"
                            value={alunoDraft.endereco}
                            onChange={(e) =>
                              setAlunoForms({
                                ...alunoForms,
                                [r.id]: { ...alunoDraft, endereco: e.target.value },
                              })
                            }
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="grid-4" style={{ alignItems: 'end' }}>
                      <div className="form-group">
                        <label className="form-label">Escola</label>
                        <select
                          className="input-plain"
                          value={escolaDraft.escolaId}
                          onChange={(e) =>
                            setEscolaForms({
                              ...escolaForms,
                              [r.id]: { ...escolaDraft, escolaId: e.target.value },
                            })
                          }
                        >
                          <option value="">Selecione a escola...</option>
                          {escolasDaRota.length > 0 && (
                            <optgroup label="Escolas dos alunos desta rota">
                              {escolasDaRota.map((esc) => (
                                <option key={esc.id} value={esc.id}>{esc.nome}</option>
                              ))}
                            </optgroup>
                          )}
                          {outrasEscolas.length > 0 && (
                            <optgroup label={escolasDaRota.length > 0 ? 'Outras escolas' : 'Escolas cadastradas'}>
                              {outrasEscolas.map((esc) => (
                                <option key={esc.id} value={esc.id}>{esc.nome}</option>
                              ))}
                            </optgroup>
                          )}
                        </select>
                      </div>

                      <div className="form-group">
                        <label className="form-label">Tipo de parada</label>
                        <select
                          className="input-plain"
                          value={escolaDraft.tipo}
                          onChange={(e) =>
                            setEscolaForms({
                              ...escolaForms,
                              [r.id]: {
                                ...escolaDraft,
                                tipo: e.target.value as 'desembarque_escola' | 'embarque_escola',
                              },
                            })
                          }
                        >
                          <option value="desembarque_escola">Desembarque na Escola</option>
                          <option value="embarque_escola">Embarque na Escola</option>
                        </select>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <div className="form-group">
                          <label className="form-label">Ordem</label>
                          <input
                            type="number"
                            min={1}
                            max={r.paradas.length + 1}
                            className="input-plain"
                            value={escolaDraft.ordem}
                            onChange={(e) =>
                              setEscolaForms({
                                ...escolaForms,
                                [r.id]: { ...escolaDraft, ordem: e.target.value },
                              })
                            }
                          />
                        </div>
                        <div className="form-group">
                          <label className="form-label">Horário</label>
                          <input
                            type="time"
                            className="input-plain"
                            value={escolaDraft.horarioEstimado}
                            onChange={(e) =>
                              setEscolaForms({
                                ...escolaForms,
                                [r.id]: { ...escolaDraft, horarioEstimado: e.target.value },
                              })
                            }
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busyKey !== null}
                        onClick={() => handleAdicionarEscola(r)}
                      >
                        {busyKey === `add-escola-${r.id}` ? 'Inserindo...' : '+ Inserir parada escolar'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Linha do Tempo Sequencial das Paradas */}
                {r.paradas.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Nenhuma parada adicionada ainda. Use os botões acima para montar o itinerário da rota.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {r.paradas.map((parada, idx) => renderTimelineStop(r, parada, idx))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
