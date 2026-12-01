import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { DashboardData } from '../types';
import { formatCurrencyBrl } from '../utils/formatters';
import {
  IconBell,
  IconChevronRight,
  IconClock,
  IconGauge,
  IconRoute,
  IconSchool,
  IconTrendingUp,
  IconUsers,
  IconWallet,
} from '../components/Icons';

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
  if (!dados) return <p style={{ color: 'var(--text-muted)' }}>Carregando painel...</p>;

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
      {/* Cabeçalho limpo com data integrada ao subtítulo e sino de notificações */}
      <div className="page-header dashboard-header">
        <div>
          <h1 className="page-title">Olá, {primeiroNome}!</h1>
          <p className="page-subtitle">
            {dataHojeFormatada} •{' '}
            {abaAtiva === 'operacional'
              ? 'Resumo da sua operação'
              : 'Resumo financeiro do mês'}
          </p>
        </div>

        <Link
          to="/notificacoes"
          className="notification-bell-btn"
          aria-label="Notificações"
          title="Notificações"
        >
          <IconBell size={19} />
          {dados.notificacoesNaoLidasCount > 0 && (
            <span className="notification-bell-badge">
              {dados.notificacoesNaoLidasCount}
            </span>
          )}
        </Link>
      </div>

      {/* Seletor de Visão alinhado à esquerda logo abaixo da saudação */}
      <div className="dashboard-toolbar">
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
      </div>

      {abaAtiva === 'operacional' ? (
        <>
          {/* 4 Cards KPI Operacionais */}
          <div className="grid-4" style={{ marginBottom: 20 }}>
            <div className="card kpi-card">
              <div className="kpi-header">
                <span className="kpi-label">Alunos transportados</span>
                <span className="kpi-icon kpi-icon-blue">
                  <IconUsers size={17} />
                </span>
              </div>
              <div className="kpi-value">{dados.kpis.alunosTransportados}</div>
              <div className="kpi-meta">Alunos ativos cadastrados</div>
            </div>

            <div className="card kpi-card">
              <div className="kpi-header">
                <span className="kpi-label">Escolas atendidas</span>
                <span className="kpi-icon kpi-icon-blue">
                  <IconSchool size={17} />
                </span>
              </div>
              <div className="kpi-value">{dados.kpis.escolasAtendidas}</div>
              <div className="kpi-meta">Na sua operação</div>
            </div>

            <div className="card kpi-card">
              <div className="kpi-header">
                <span className="kpi-label">Rotas ativas</span>
                <span className="kpi-icon kpi-icon-amber">
                  <IconRoute size={17} />
                </span>
              </div>
              <div className="kpi-value">{dados.kpis.rotasAtivas}</div>
              <div className="kpi-meta">Trajetos configurados</div>
            </div>

            <div className="card kpi-card">
              <div className="kpi-header">
                <span className="kpi-label">Ocupação da frota</span>
                <span className={`kpi-icon ${percentualOcupacao >= 90 ? 'kpi-icon-amber' : 'kpi-icon-green'}`}>
                  <IconGauge size={17} />
                </span>
              </div>
              <div className="kpi-value">
                {dados.kpis.alunosAlocadosFrota} / {dados.kpis.capacidadeTotalFrota}
              </div>
              <div className="kpi-meta tabular-nums">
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
                          <div className="tabular-nums" style={{ fontWeight: 700 }}>{vanAtiva.ano}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Capacidade</div>
                          <div className="tabular-nums" style={{ fontWeight: 700 }}>{vanAtiva.quantidadeLugares} lugares</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Quilometragem</div>
                          <div className="tabular-nums" style={{ fontWeight: 700 }}>
                            {vanAtiva.kmAtual.toLocaleString('pt-BR')} km{' '}
                            <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--text-muted)' }}>
                              em {formatarData(vanAtiva.dataAtualizacaoKm)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span
                        className="tabular-nums"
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
                      <span className="tabular-nums">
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
                          <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Última: {formatarData(vanAtiva.dataUltimaTrocaOleo)}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="tabular-nums" style={{ fontWeight: 700, fontSize: 13 }}>{vanAtiva.kmProximaTrocaOleo.toLocaleString('pt-BR')} km</div>
                          <span style={{ fontSize: 11, color: vanAtiva.kmProximaTrocaOleo - vanAtiva.kmAtual <= 1500 ? 'var(--amber-text)' : 'var(--green-text)', fontWeight: 600 }}>
                            {vanAtiva.kmProximaTrocaOleo - vanAtiva.kmAtual <= 1500 ? 'Em breve' : 'Em dia'}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>Licenciamento</div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Situação: {vanAtiva.situacaoLicenciamento}</div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="tabular-nums" style={{ fontWeight: 600, fontSize: 13 }}>{formatarData(vanAtiva.dataVencimentoLicenciamento)}</div>
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{vanAtiva.situacaoLicenciamento}</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>Vistoria</div>
                          <div className="tabular-nums" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Realizada em {formatarData(vanAtiva.dataUltimaVistoria)}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="tabular-nums" style={{ fontWeight: 700, fontSize: 13 }}>{formatarData(vanAtiva.dataProximaVistoria)}</div>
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
                      <div className="tabular-nums" style={{ fontWeight: 700, fontSize: 13 }}>{formatarData(dados.motorista.cnhValidade)}</div>
                      {diasCnh !== null && (
                        <span
                          className="tabular-nums"
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            color: diasCnh < 0 ? 'var(--red-text)' : diasCnh <= 30 ? 'var(--amber-text)' : 'var(--green-text)',
                          }}
                        >
                          {diasCnh < 0 ? 'Vencida' : diasCnh <= 30 ? `Vence em ${diasCnh}d` : 'Em dia'}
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
                          gap: 8,
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: 14 }}>{r.nome}</span>
                        <span className="tabular-nums" style={{ fontSize: 13, color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <span>Pico {r.ocupacaoPico ?? r.alunosCount}/{r.capacidadeVan} • {r.alunosCount} alunos</span>
                          <IconChevronRight size={15} />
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
                        <span className="status-dot" style={{ background: 'var(--golden-amber)' }} />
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
            <div className="card kpi-card">
              <div className="kpi-header">
                <span className="kpi-label">Receita recebida (mês)</span>
                <span className="kpi-icon kpi-icon-green">
                  <IconTrendingUp size={17} />
                </span>
              </div>
              <div className="kpi-value" style={{ color: 'var(--green-text)' }}>
                {formatCurrencyBrl(dados.financeiro.receitaRecebidaMes)}
              </div>
              <div className="kpi-meta">Parcelas pagas no mês</div>
            </div>

            <div className="card kpi-card">
              <div className="kpi-header">
                <span className="kpi-label">A receber / Pendente (mês)</span>
                <span className="kpi-icon kpi-icon-amber">
                  <IconClock size={17} />
                </span>
              </div>
              <div className="kpi-value" style={{ color: 'var(--amber-text)' }}>
                {formatCurrencyBrl(dados.financeiro.receitaPendenteMes)}
              </div>
              <div className="kpi-meta">Pendente ou em atraso</div>
            </div>

            <div className="card kpi-card">
              <div className="kpi-header">
                <span className="kpi-label">Gastos no mês</span>
                <span className="kpi-icon kpi-icon-blue">
                  <IconWallet size={17} />
                </span>
              </div>
              <div className="kpi-value">
                {formatCurrencyBrl(dados.financeiro.gastosNoMes)}
              </div>
              <div className="kpi-meta">Combustível e manutenção</div>
            </div>

            <div className="card kpi-card">
              <div className="kpi-header">
                <span className="kpi-label">Saldo líquido (mês)</span>
                <span className={`kpi-icon ${saldoPositivo ? 'kpi-icon-green' : 'kpi-icon-red'}`}>
                  <IconTrendingUp size={17} />
                </span>
              </div>
              <div
                className="kpi-value"
                style={{ color: saldoPositivo ? 'var(--green-text)' : 'var(--red-text)' }}
              >
                {formatCurrencyBrl(dados.financeiro.saldoLiquidoMes)}
              </div>
              <div className="kpi-meta">Receita recebida − gastos no mês</div>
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
                        <line x1="40" y1={y} x2="520" y2={y} stroke="var(--border)" strokeWidth="1" />
                        <text x="0" y={y + 4} fontSize="10" fill="var(--text-muted)">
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
                          <rect x={xBase - 8} y="20" width="54" height="175" rx="8" fill="var(--blue-soft)" />
                        )}
                        <rect
                          x={xBase}
                          y={170 - hComb}
                          width="16"
                          height={Math.max(2, hComb)}
                          rx="4"
                          fill="var(--royal-blue)"
                        />
                        <rect
                          x={xBase + 20}
                          y={170 - hMan}
                          width="16"
                          height={Math.max(2, hMan)}
                          rx="4"
                          fill="var(--golden-amber)"
                        />
                        <text
                          x={xBase + 18}
                          y="190"
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight={item.atual ? '700' : '400'}
                          fill={item.atual ? 'var(--blue-text)' : 'var(--text-muted)'}
                        >
                          {item.mes}
                        </text>
                      </g>
                    );
                  })}
                </svg>

                {mesAtualSerie && (
                  <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--text-muted)', marginTop: 10, flexWrap: 'wrap', gap: 6 }}>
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
                      <strong className="tabular-nums" style={{ fontSize: 14 }}>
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
                      <strong className="tabular-nums" style={{ fontSize: 14 }}>{formatCurrencyBrl(valorLicenciamentoVan)}</strong>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>Vistoria (semestral / 2× ao ano)</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          Valor unitário informado no veículo
                        </div>
                      </div>
                      <strong className="tabular-nums" style={{ fontSize: 14 }}>{formatCurrencyBrl(valorVistoriaVan)}</strong>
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
                        <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--prussian-blue)' }}>
                          Reserva mensal estimada
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {vanAtiva.modelo} ({vanAtiva.placa})
                        </div>
                      </div>
                      <strong className="tabular-nums" style={{ fontSize: 17, color: 'var(--blue-text)' }}>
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
                            <span className="tabular-nums" style={{ fontWeight: 400, fontSize: 12, color: 'var(--text-muted)' }}>
                              ({p.mesReferencia})
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            Resp.: {p.responsavel.nome}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div className="tabular-nums" style={{ fontWeight: 700, fontSize: 13 }}>{formatCurrencyBrl(p.valor)}</div>
                          <span className={`badge ${p.status === 'atrasado' ? 'badge-red' : 'badge-amber'}`}>
                            {p.status === 'atrasado' ? 'Atrasado' : 'Pendente'}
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
                        <span
                          className="status-dot"
                          style={{ background: n.tipo === 'contrato' ? 'var(--royal-blue)' : 'var(--golden-amber)' }}
                        />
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
