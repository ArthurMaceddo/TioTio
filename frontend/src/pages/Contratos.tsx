import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch, BASE_UPLOAD_URL } from '../services/api';
import { Contrato } from '../types';
import { ContratoRenovacaoState } from './ContratoForm';
import { formatCurrencyBrl } from '../utils/formatters';
import { IconFileText, IconTrash } from '../components/Icons';

function formatarDataUtc(iso?: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

export const Contratos: React.FC = () => {
  const navigate = useNavigate();
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [contratoSelecionado, setContratoSelecionado] = useState<Contrato | null>(null);
  const [mesRef, setMesRef] = useState(new Date().toISOString().slice(0, 7));
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; msg: string } | null>(null);
  const feedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function carregar() {
    const c = await apiFetch<Contrato[]>('/contratos');
    setContratos(c);
    if (contratoSelecionado) {
      const atualizado = c.find((item) => item.id === contratoSelecionado.id) || null;
      setContratoSelecionado(atualizado);
    }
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

  async function atualizarStatusContrato(contrato: Contrato, novoStatus: string) {
    const fd = new FormData();
    fd.append('status', novoStatus);
    await apiFetch(`/contratos/${contrato.id}`, { method: 'PUT', body: fd });
    carregar();
  }

  async function lancarParcela(e: React.FormEvent) {
    e.preventDefault();
    if (!contratoSelecionado) return;
    try {
      await apiFetch(`/contratos/${contratoSelecionado.id}/pagamentos`, {
        method: 'POST',
        body: JSON.stringify({
          mesReferencia: mesRef,
          valor: contratoSelecionado.valorMensal,
          status: 'pago',
        }),
      });
      carregar();
    } catch (err: any) {
      mostrarFeedback('erro', err.message);
    }
  }

  async function togglePagamento(pagamentoId: number) {
    await apiFetch(`/pagamentos/${pagamentoId}/toggle`, { method: 'PATCH' });
    carregar();
  }

  async function handleRemoverDocumento(contrato: Contrato) {
    if (!window.confirm(`Tem certeza que deseja remover o PDF anexado ao contrato de "${contrato.aluno.nome}"?`)) {
      return;
    }

    try {
      await apiFetch(`/contratos/${contrato.id}/documento`, { method: 'DELETE' });
      mostrarFeedback('sucesso', `PDF do contrato de "${contrato.aluno.nome}" removido com sucesso.`);
      carregar();
    } catch (err: any) {
      mostrarFeedback('erro', err?.message || 'Erro ao remover o PDF do contrato.');
    }
  }

  async function handleExcluir(contrato: Contrato) {
    if (
      !window.confirm(
        `Tem certeza que deseja excluir o contrato (${contrato.semestre || 'Semestral'}) do aluno "${contrato.aluno.nome}"? Todas as parcelas vinculadas também serão removidas.`,
      )
    ) {
      return;
    }

    try {
      await apiFetch(`/contratos/${contrato.id}`, { method: 'DELETE' });
      if (contratoSelecionado?.id === contrato.id) {
        setContratoSelecionado(null);
      }
      mostrarFeedback('sucesso', `Contrato de "${contrato.aluno.nome}" excluído com sucesso.`);
      carregar();
    } catch (err: any) {
      mostrarFeedback('erro', err?.message || 'Erro ao excluir contrato.');
    }
  }

  function handleRenovar(contrato: Contrato) {
    const dataInicioRenovacao = contrato.dataFim
      ? contrato.dataFim.slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    const state: ContratoRenovacaoState = {
      renovacao: {
        alunoId: contrato.alunoId,
        responsavelId: contrato.responsavelId,
        rotaId: contrato.rotaId ?? null,
        valorMensal: contrato.valorMensal,
        dataInicio: dataInicioRenovacao,
        semestreAnterior: contrato.semestre,
      },
    };

    navigate('/contratos/novo', { state });
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Contratos e Pagamentos</h1>
          <p className="page-subtitle">Controle contratos semestrais, upload de PDFs assinados e parcelas mensais.</p>
        </div>
        <Link to="/contratos/novo" className="btn btn-primary">
          + Novo contrato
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

      {/* Painel de Pagamentos do Contrato Selecionado */}
      {contratoSelecionado && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--royal-blue)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h3 style={{ fontSize: 17 }}>
                Pagamentos — {contratoSelecionado.aluno.nome} (Resp.: {contratoSelecionado.responsavel.nome})
              </h3>
              <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Semestre {contratoSelecionado.semestre} ({formatarDataUtc(contratoSelecionado.dataInicio)} a {formatarDataUtc(contratoSelecionado.dataFim)}) • Mensalidade: {formatCurrencyBrl(contratoSelecionado.valorMensal)} • Total (6 meses): {formatCurrencyBrl(contratoSelecionado.valorTotal || contratoSelecionado.valorMensal * 6)}
              </p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => setContratoSelecionado(null)}>
              Fechar pagamentos
            </button>
          </div>

          <form onSubmit={lancarParcela} style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <input type="month" className="input-plain" style={{ width: 180 }} value={mesRef} onChange={(e) => setMesRef(e.target.value)} required />
            <button type="submit" className="btn btn-primary btn-sm">+ Gerar mensalidade</button>
          </form>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Pago</th>
                  <th>Mês de referência</th>
                  <th>Valor</th>
                  <th>Status</th>
                  <th>Data do pagamento</th>
                </tr>
              </thead>
              <tbody>
                {contratoSelecionado.pagamentos.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={p.status === 'pago'}
                        onChange={() => togglePagamento(p.id)}
                        style={{ width: 20, height: 20, cursor: 'pointer' }}
                      />
                    </td>
                    <td><strong>{p.mesReferencia}</strong></td>
                    <td>{formatCurrencyBrl(p.valor)}</td>
                    <td>
                      <span className={`badge ${p.status === 'pago' ? 'badge-green' : p.status === 'atrasado' ? 'badge-red' : 'badge-amber'}`}>
                        {p.status === 'pago' ? 'Pago' : p.status === 'atrasado' ? 'Atrasado' : 'Pendente'}
                      </span>
                    </td>
                    <td>
                      {p.dataPagamento ? formatarDataUtc(p.dataPagamento) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Listagem de Contratos */}
      <div className="card table-container">
        {contratos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <IconFileText size={24} />
            </div>
            <div className="empty-state-title">Nenhum contrato cadastrado</div>
            <div className="empty-state-desc">
              Crie um contrato semestral para gerar automaticamente as 6 parcelas mensais e acompanhar pagamentos.
            </div>
            <Link to="/contratos/novo" className="btn btn-primary">
              + Novo contrato
            </Link>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Aluno / Responsável</th>
                <th>Período Semestral</th>
                <th>Valor Mensal</th>
                <th>Valor Total (6 meses)</th>
                <th>Status</th>
                <th>Documento / Link</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {contratos.map((c) => {
                const totalContrato = c.valorTotal || c.valorMensal * 6;
                return (
                  <tr key={c.id}>
                    <td>
                      <div><strong>{c.aluno.nome}</strong></div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Resp.: {c.responsavel.nome}</div>
                    </td>
                    <td>
                      <div>
                        <span className="badge badge-blue">{c.semestre || 'Semestral'}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                        {formatarDataUtc(c.dataInicio)} até {formatarDataUtc(c.dataFim)}
                      </div>
                    </td>
                    <td>{formatCurrencyBrl(c.valorMensal)}/mês</td>
                    <td><strong>{formatCurrencyBrl(totalContrato)}</strong></td>
                    <td>
                      <select
                        className="input-plain"
                        style={{ height: 34, fontSize: 13 }}
                        value={c.status}
                        onChange={(e) => atualizarStatusContrato(c, e.target.value)}
                      >
                        <option value="pendente">Pendente</option>
                        <option value="enviado">Enviado</option>
                        <option value="assinado">Assinado</option>
                        <option value="cancelado">Cancelado</option>
                      </select>
                    </td>
                    <td style={{ fontSize: 13 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {c.documentoUrl && (
                          <>
                            <a href={`${BASE_UPLOAD_URL}${c.documentoUrl}`} target="_blank" rel="noreferrer">
                              Abrir PDF ↗
                            </a>
                            <button
                              type="button"
                              className="icon-btn icon-btn-danger"
                              title="Remover PDF"
                              aria-label={`Remover PDF do contrato de ${c.aluno.nome}`}
                              onClick={() => handleRemoverDocumento(c)}
                            >
                              <IconTrash size={15} />
                            </button>
                          </>
                        )}
                        {c.linkAssinatura && (
                          <a href={c.linkAssinatura} target="_blank" rel="noreferrer">
                            Link assinatura ↗
                          </a>
                        )}
                        {!c.documentoUrl && !c.linkAssinatura && '—'}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button className="btn btn-blue btn-sm" onClick={() => setContratoSelecionado(c)}>
                          Parcelas ({c.pagamentos.length})
                        </button>
                        <button className="btn btn-outline-amber btn-sm" onClick={() => handleRenovar(c)}>
                          Renovar (6 meses)
                        </button>
                        <Link to={`/contratos/${c.id}/editar`} className="btn btn-secondary btn-sm">
                          Editar
                        </Link>
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleExcluir(c)}>
                          Excluir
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
