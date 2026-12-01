import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { DashboardData } from '../types';
import { formatCurrencyBrl } from '../utils/formatters';

type DashboardTab = 'operacional' | 'financeiro';

const TIPOS_OPERACIONAIS = new Set(['oleo', 'licenciamento', 'vistoria', 'km', 'cnh']);
const TIPOS_FINANCEIROS = new Set(['pagamento', 'contrato']);

function formatarData(dataIso?: string | null): string {
  if (!dataIso) return 'Não informada';
  return new Date(dataIso).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function getDiasRestantes(dataIso?: string | null): number | null {
  if (!dataIso) return null;
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const alvo = new Date(dataIso);
  alvo.setHours(0, 0, 0, 0);
  return Math.ceil((alvo.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
}

export const Dashboard: React.FC = () => {
  const [dados, setDados] = useState<DashboardData | null>(null);
  const [vanSelecionadaId, setVanSelecionadaId] = useState<number | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<DashboardTab>('operacional');
  const [erro, setErro] = useState('');

  useEffect(() => {
    apiFetch<DashboardData>('/dashboard')
      .then((res) => {
        setDados(res);
        if (res.vans.length > 0) setVanSelecionadaId(res.vans[0].id);
      })
      .catch((err) => setErro(err.message));
  }, []);

  if (erro) return <div className="alert-error">{erro}</div>;
  if (!dados) return <p>Carregando painel...</p>;

  const primeiroNome = dados.motorista.nome.split(' ')[0];
  const vanAtiva = dados.vans.find((v) => v.id === vanSelecionadaId) || dados.vans[0];

  const maxDespesa = Math.max(
    1200,
    ...dados.seriesDespesas.flatMap((s) => [s.combustivel, s.manutencao]),
  );

  const mesAtualSerie = dados.seriesDespesas[dados.seriesDespesas.length - 1];
  const dataHojeFormatada = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const percentualOcupacao =
    dados.kpis.capacidadeTotalFrota > 0
      ? Math.round((dados.kpis.alunosAlocadosFrota / dados.kpis.capacidadeTotalFrota) * 100)
      : 0;

  const diasCnh = getDiasRestantes(dados.motorista.cnhValidade);

  const alertasOperacionais = (dados.notificacoesOperacionais || []).filter((n) =>
    TIPOS_OPERACIONAIS.has(n.tipo),
  );
  const alertasFinanceiros = (dados.notificacoesFinanceiras || []).filter((n) =>
    TIPOS_FINANCEIROS.has(n.tipo),
  );

  const valorIpvaVan = vanAtiva ? (vanAtiva.ipvaIsento ? 0 : vanAtiva.valorIpva ?? 0) : 0;
  const valorLicenciamentoVan = vanAtiva?.valorLicenciamento ?? 0;
  const valorVistoriaVan = vanAtiva?.valorVistoria ?? 0;
  const reservaMensalEstimada =
    (valorIpvaVan + valorLicenciamentoVan + valorVistoriaVan * 2) / 12;

  const saldoPositivo = dados.financeiro.saldoLiquidoMes >= 0;

  return (
    <div>
      {/* Cabeçalho com Toggle Operacional | Financeiro */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Olá, {primeiroNome}!</h1>
          <p className="page-subtitle">
            {abaAtiva === 'operacional'
              ? 'Visão operacional de veículos, rotas, alunos e manutenção.'
              : 'Visão financeira de receitas, pendências, despesas e custos fixos.'}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div className="segmented-toggle" role="tablist" aria-label="Modo do painel">
            <button
              type="button"
              role="tab"
              aria-selected={abaAtiva === 'operacional'}
              className={`segmented-toggle-btn ${abaAtiva === 'operacional' ? 'active' : ''}`}
              onClick={() => setAbaAtiva('operacional')}
            >
              Operacional
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={abaAtiva === 'financeiro'}
              className={`segmented-toggle-btn ${abaAtiva === 'financeiro' ? 'active-finance' : ''}`}
              onClick={() => setAbaAtiva('financeiro')}
            >
              Financeiro
            </button>
          </div>

          <div className="card" style={{ padding: '8px 14px', fontSize: 13, fontWeight: 500 }}>
            {dataHojeFormatada}
          </div>

          <Link to="/notificacoes" className="card" style={{ padding: '8px 12px', position: 'relative' }}>
            Alertas
            {dados.notificacoesNaoLidasCount > 0 && (
              <span className="badge badge-amber" style={{ marginLeft: 6 }}>
                {dados.notificacoesNaoLidasCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {abaAtiva === 'operacional' ? (
        <>
          {/* 4 Cards KPI Operacionais */}
          <div className="grid-4" style={{ marginBottom: 20 }}>
            <div className="card">
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Alunos transportados</div>
              <div style={{ fontSize: 30, fontWeight: 700, margin: '6px 0' }}>
                {dados.kpis.alunosTransportados}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Alunos ativos cadastrados</div>
            </div>

            <div className="card">
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Escolas atendidas</div>
              <div style={{ fontSize: 30, fontWeight: 700, margin: '6px 0' }}>
                {dados.kpis.escolasAtendidas}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Na sua operação</div>
            </div>

            <div className="card">
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Rotas ativas</div>
              <div style={{ fontSize: 30, fontWeight: 700, margin: '6px 0' }}>
                {dados.kpis.rotasAtivas}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Trajetos configurados</div>
            </div>

            <div className="card">
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Ocupação da frota</div>
              <div style={{ fontSize: 28, fontWeight: 700, margin: '6px 0' }}>
                {dados.kpis.alunosAlocadosFrota} / {dados.kpis.capacidadeTotalFrota}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {dados.kpis.capacidadeTotalFrota > 0
                  ? `${percentualOcupacao}% dos assentos ocupados`
                  : 'Nenhum veículo cadastrado'}
              </div>
            </div>
          </div>

          {/* Grid Principal Operacional */}
          <div className="grid-2">
            {/* Coluna Esquerda: Veículo + Manutenção e Documentação */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <h2 style={{ fontSize: 17, fontWeight: 700 }}>
                      {vanAtiva ? `${vanAtiva.marca} ${vanAtiva.modelo}` : 'Nenhum veículo'}
                    </h2>
                    {dados.vans.length > 1 && (
                      <select
                        className="input-plain"
                        style={{ height: 32, fontSize: 12, width: 'auto' }}
                        value={vanAtiva?.id}
                        onChange={(e) => setVanSelecionadaId(Number(e.target.value))}
                      >
                        {dados.vans.map((v) => (
                          <option key={v.id} value={v.id}>{v.modelo} ({v.placa})</option>
                        ))}
                      </select>
                    )}
                  </div>
                  <Link to="/veiculos" style={{ fontSize: 13, fontWeight: 600 }}>Ver detalhes ↗</Link>
                </div>

                {vanAtiva ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Ano</div>
                          <div style={{ fontWeight: 700 }}>{vanAtiva.ano}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Capacidade</div>
                          <div style={{ fontWeight: 700 }}>{vanAtiva.quantidadeLugares} lugares</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Quilometragem</div>
                          <div style={{ fontWeight: 700 }}>
                            {vanAtiva.kmAtual.toLocaleString('pt-BR')} km{' '}
                            <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>
                              em {formatarData(vanAtiva.dataAtualizacaoKm)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span
                        style={{
                          background: 'var(--bright-snow)',
                          border: '1px solid var(--border)',
                          padding: '4px 10px',
                          borderRadius: 6,
                          fontWeight: 700,
                          fontSize: 12,
                        }}
                      >
                        {vanAtiva.placa}
                      </span>
                    </div>

                    <div className="alert-info">
                      <span>
                        Próxima troca de óleo prevista aos <strong>{vanAtiva.kmProximaTrocaOleo.toLocaleString('pt-BR')} km</strong> (restam{' '}
                        {Math.max(0, vanAtiva.kmProximaTrocaOleo - vanAtiva.kmAtual).toLocaleString('pt-BR')} km).
                      </span>
                    </div>
                  </>
                ) : (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Cadastre uma van para acompanhar quilometragem e manutenção.</p>
                )}
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div>
                    <h2 style={{ fontSize: 17, fontWeight: 700 }}>Manutenção e documentação</h2>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>Prazos operacionais do veículo e CNH</p>
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Próximo vencimento</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {vanAtiva && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>Troca de óleo</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Última: {formatarData(vanAtiva.dataUltimaTrocaOleo)}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{vanAtiva.kmProximaTrocaOleo.toLocaleString('pt-BR')} km</div>
                          <span style={{ fontSize: 11, color: vanAtiva.kmProximaTrocaOleo - vanAtiva.kmAtual <= 1500 ? '#D97706' : 'var(--green-text)', fontWeight: 600 }}>
                            {vanAtiva.kmProximaTrocaOleo - vanAtiva.kmAtual <= 1500 ? '• Em breve' : 'Em dia'}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>Licenciamento</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Situação: {vanAtiva.situacaoLicenciamento}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>{formatarData(vanAtiva.dataVencimentoLicenciamento)}</div>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{vanAtiva.situacaoLicenciamento}</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>Vistoria</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Realizada em {formatarData(vanAtiva.dataUltimaVistoria)}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{formatarData(vanAtiva.dataProximaVistoria)}</div>
                        </div>
                      </div>
                    </>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: vanAtiva ? '1px solid var(--border)' : 'none', paddingTop: vanAtiva ? 10 : 0 }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>Validade da CNH</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Habilitação do motorista</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, fontSize: 13 }}>{formatarData(dados.motorista.cnhValidade)}</div>
                      {diasCnh !== null && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: diasCnh < 0 ? 'var(--red-text)' : diasCnh <= 30 ? '#D97706' : 'var(--green-text)',
                          }}
                        >
                          {diasCnh < 0 ? '• Vencida' : diasCnh <= 30 ? `• Vence em ${diasCnh}d` : 'Em dia'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Coluna Direita: Rotas de hoje + Alertas operacionais */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 style={{ fontSize: 17, fontWeight: 700 }}>Rotas de hoje</h2>
                    <span className="badge badge-blue">{dados.rotasHoje.length} rotas</span>
                  </div>
                  <Link to="/rotas" style={{ fontSize: 13, fontWeight: 600 }}>Gerenciar ↗</Link>
                </div>

                {dados.rotasHoje.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Nenhuma rota cadastrada ainda.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {dados.rotasHoje.map((r) => (
                      <Link
                        key={r.id}
                        to="/rotas"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 12px',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-md)',
                          color: 'var(--prussian-blue)',
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: 14 }}>{r.nome}</span>
                        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                          {r.alunosCount} / {r.capacidadeVan} alunos ›
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 style={{ fontSize: 17, fontWeight: 700 }}>Alertas operacionais</h2>
                    <span className="badge badge-amber">{alertasOperacionais.length}</span>
                  </div>
                  <Link to="/notificacoes" style={{ fontSize: 13, fontWeight: 600 }}>Ver todas ↗</Link>
                </div>

                {alertasOperacionais.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Nenhuma pendência de manutenção, documentação ou CNH no momento.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {alertasOperacionais.map((n) => (
                      <div key={n.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13 }}>
                        <span style={{ color: 'var(--golden-amber)', fontWeight: 700 }}>●</span>
                        <span>{n.mensagem}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* 4 Cards KPI Financeiros */}
          <div className="grid-4" style={{ marginBottom: 20 }}>
            <div className="card">
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Receita recebida (mês)</div>
              <div style={{ fontSize: 28, fontWeight: 700, margin: '6px 0', color: 'var(--green-text)' }}>
                {formatCurrencyBrl(dados.financeiro.receitaRecebidaMes)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Parcelas pagas no mês</div>
            </div>

            <div className="card">
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>A receber / Pendente (mês)</div>
              <div style={{ fontSize: 28, fontWeight: 700, margin: '6px 0', color: '#B45309' }}>
                {formatCurrencyBrl(dados.financeiro.receitaPendenteMes)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Pendente ou em atraso</div>
            </div>

            <div className="card">
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Gastos no mês</div>
              <div style={{ fontSize: 28, fontWeight: 700, margin: '6px 0' }}>
                {formatCurrencyBrl(dados.financeiro.gastosNoMes)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Combustível e manutenção</div>
            </div>

            <div className="card">
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>Saldo líquido (mês)</div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  margin: '6px 0',
                  color: saldoPositivo ? 'var(--green-text)' : 'var(--red-text)',
                }}
              >
                {formatCurrencyBrl(dados.financeiro.saldoLiquidoMes)}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Receita recebida − gastos no mês
              </div>
            </div>
          </div>

          {/* Grid Principal Financeiro */}
          <div className="grid-2">
            {/* Coluna Esquerda: Gráfico Despesas + Custos fixos e documentação */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <h2 style={{ fontSize: 17, fontWeight: 700 }}>Despesas (6 meses)</h2>
                  <Link to="/gastos" style={{ fontSize: 13, fontWeight: 600 }}>Ver detalhes ↗</Link>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 16 }}>
                  <div style={{ display: 'flex', gap: 16 }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--royal-blue)' }} />
                      Combustível
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span style={{ width: 9, height: 9, borderRadius: 2, background: 'var(--golden-amber)' }} />
                      Manutenção
                    </span>
                  </div>
                  <span style={{ color: 'var(--text-muted)' }}>Valores em R$</span>
                </div>

                <svg viewBox="0 0 540 210" style={{ width: '100%', height: 210 }}>
                  {[0, 0.5, 1].map((fator, idx) => {
                    const y = 170 - fator * 140;
                    return (
                      <g key={idx}>
                        <line x1="40" y1={y} x2="520" y2={y} stroke="#E2E8F0" strokeWidth="1" />
                        <text x="0" y={y + 4} fontSize="10" fill="#64748B">
                          {Math.round(maxDespesa * fator)}
                        </text>
                      </g>
                    );
                  })}

                  {dados.seriesDespesas.map((item, i) => {
                    const xBase = 55 + i * 78;
                    const hComb = (item.combustivel / maxDespesa) * 140;
                    const hMan = (item.manutencao / maxDespesa) * 140;

                    return (
                      <g key={item.mes}>
                        {item.atual && (
                          <rect x={xBase - 8} y="20" width="54" height="175" rx="8" fill="#EFF6FF" />
                        )}
                        <rect
                          x={xBase}
                          y={170 - hComb}
                          width="16"
                          height={Math.max(2, hComb)}
                          rx="4"
                          fill="#2563EB"
                        />
                        <rect
                          x={xBase + 20}
                          y={170 - hMan}
                          width="16"
                          height={Math.max(2, hMan)}
                          rx="4"
                          fill="#FBBF24"
                        />
                        <text
                          x={xBase + 18}
                          y="190"
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight={item.atual ? '700' : '400'}
                          fill={item.atual ? '#2563EB' : '#64748B'}
                        >
                          {item.mes}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {mesAtualSerie && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', marginTop: 10 }}>
                    <span>
                      {mesAtualSerie.mes}: combustível {formatCurrencyBrl(mesAtualSerie.combustivel)} + manutenção{' '}
                      {formatCurrencyBrl(mesAtualSerie.manutencao)}
                    </span>
                    <strong style={{ color: 'var(--prussian-blue)' }}>Total: {formatCurrencyBrl(mesAtualSerie.total)}</strong>
                  </div>
                )}
              </div>

              <div className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
                  <div>
                    <h2 style={{ fontSize: 17, fontWeight: 700 }}>Custos fixos e documentação do veículo</h2>
                    <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Previsão anual diluída por mês: (IPVA + Licenciamento + 2× Vistoria) ÷ 12
                    </p>
                  </div>
                  {dados.vans.length > 1 && (
                    <select
                      className="input-plain"
                      style={{ height: 32, fontSize: 12, width: 'auto' }}
                      value={vanAtiva?.id}
                      onChange={(e) => setVanSelecionadaId(Number(e.target.value))}
                    >
                      {dados.vans.map((v) => (
                        <option key={v.id} value={v.id}>{v.modelo} ({v.placa})</option>
                      ))}
                    </select>
                  )}
                </div>

                {vanAtiva ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>IPVA</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Situação: {vanAtiva.ipvaIsento ? 'Isento' : vanAtiva.situacaoIpva}
                        </div>
                      </div>
                      <strong style={{ fontSize: 14 }}>
                        {vanAtiva.ipvaIsento ? 'Isento (R$ 0,00)' : formatCurrencyBrl(valorIpvaVan)}
                      </strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>Licenciamento</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Situação: {vanAtiva.situacaoLicenciamento}
                        </div>
                      </div>
                      <strong style={{ fontSize: 14 }}>{formatCurrencyBrl(valorLicenciamentoVan)}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>Vistoria (semestral / 2× ao ano)</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Valor unitário informado no veículo
                        </div>
                      </div>
                      <strong style={{ fontSize: 14 }}>{formatCurrencyBrl(valorVistoriaVan)}</strong>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--blue-soft)',
                        border: '1px solid rgba(37, 99, 235, 0.2)',
                        marginTop: 4,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--oxford-navy)' }}>
                          Reserva mensal estimada
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {vanAtiva.modelo} ({vanAtiva.placa})
                        </div>
                      </div>
                      <strong style={{ fontSize: 17, color: 'var(--royal-blue)' }}>
                        {formatCurrencyBrl(reservaMensalEstimada)}/mês
                      </strong>
                    </div>
                  </div>
                ) : (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>Nenhum veículo cadastrado.</p>
                )}
              </div>
            </div>

            {/* Coluna Direita: Pendências financeiras e contratos */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <h2 style={{ fontSize: 17, fontWeight: 700 }}>Pendências financeiras e contratos</h2>
                  <span className="badge badge-blue">{dados.financeiro.contratosAtivosCount} ativos</span>
                </div>
                <Link to="/contratos" style={{ fontSize: 13, fontWeight: 600 }}>Gerenciar contratos ↗</Link>
              </div>

              <div>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>
                  Mensalidades pendentes / em atraso
                </div>

                {dados.financeiro.pagamentosPendentesRecentes.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Nenhuma parcela pendente ou atrasada no momento.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {dados.financeiro.pagamentosPendentesRecentes.map((p) => (
                      <Link
                        key={p.id}
                        to="/contratos"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 12px',
                          border: '1px solid var(--border)',
                          borderRadius: 'var(--radius-md)',
                          color: 'var(--prussian-blue)',
                          gap: 10,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>
                            {p.aluno.nome}{' '}
                            <span style={{ fontWeight: 400, fontSize: 12, color: 'var(--text-muted)' }}>
                              ({p.mesReferencia})
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Resp.: {p.responsavel.nome}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 700, fontSize: 13 }}>{formatCurrencyBrl(p.valor)}</div>
                          <span className={`badge ${p.status === 'atrasado' ? 'badge-red' : 'badge-amber'}`}>
                            {p.status}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-muted)' }}>
                    Alertas de contratos e cobranças ({alertasFinanceiros.length})
                  </span>
                  <Link to="/notificacoes" style={{ fontSize: 12, fontWeight: 600 }}>Ver todos ↗</Link>
                </div>

                {alertasFinanceiros.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                    Nenhum alerta financeiro ou de renovação de contrato.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {alertasFinanceiros.map((n) => (
                      <div key={n.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13 }}>
                        <span style={{ color: n.tipo === 'contrato' ? 'var(--royal-blue)' : 'var(--golden-amber)', fontWeight: 700 }}>●</span>
                        <span>{n.mensagem}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
