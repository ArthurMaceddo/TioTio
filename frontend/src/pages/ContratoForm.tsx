import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiFetch, BASE_UPLOAD_URL } from '../services/api';
import { Aluno, Contrato, Escola, Responsavel, Rota } from '../types';
import {
  EMPTY_ADDRESS,
  formatStructuredAddress,
  isStructuredAddressComplete,
  StructuredAddress,
  StructuredAddressFields,
} from '../components/StructuredAddressFields';
import { formatCpf, formatCurrencyBrl, formatTelefone } from '../utils/formatters';
import { IconTrash } from '../components/Icons';

export interface ContratoRenovacaoState {
  renovacao?: {
    alunoId: number;
    responsavelId: number;
    rotaId?: number | null;
    valorMensal: number;
    dataInicio: string;
    semestreAnterior?: string;
  };
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addMonthsToIso(isoDate: string, months: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return '';
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const totalMonths = y * 12 + m + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, maxDay);
  return `${String(targetYear).padStart(4, '0')}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

function sugerirSemestreIso(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  return `${year}/${month <= 6 ? 1 : 2}`;
}

export const ContratoForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const isEditing = Boolean(id);
  const editandoId = id ? Number(id) : null;
  const renovacao = !isEditing
    ? (location.state as ContratoRenovacaoState | null)?.renovacao
    : undefined;

  const initialDataInicio = renovacao?.dataInicio || getTodayIso();

  const [alunos, setAlunos] = useState<Aluno[]>([]);
  const [responsaveis, setResponsaveis] = useState<Responsavel[]>([]);
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [rotas, setRotas] = useState<Rota[]>([]);

  const [respMode, setRespMode] = useState<'existente' | 'novo'>('existente');
  const [alunoMode, setAlunoMode] = useState<'existente' | 'novo'>('existente');

  const [form, setForm] = useState({
    alunoId: renovacao ? String(renovacao.alunoId) : '',
    responsavelId: renovacao ? String(renovacao.responsavelId) : '',
    rotaId: renovacao?.rotaId ? String(renovacao.rotaId) : '',
    valorMensal: renovacao ? String(renovacao.valorMensal) : '',
    dataInicio: initialDataInicio,
    dataFim: addMonthsToIso(initialDataInicio, 6),
    semestre: sugerirSemestreIso(initialDataInicio),
    status: 'pendente',
    linkAssinatura: '',
    horarioEmbarqueEstimado: '06:30',
    enderecoEmbarque: '',
  });
  const [documentoAtualUrl, setDocumentoAtualUrl] = useState<string | null>(null);
  const [enderecoEmbarqueManual, setEnderecoEmbarqueManual] = useState(false);

  const [novoResp, setNovoResp] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    email: '',
  });
  const [respAddress, setRespAddress] = useState<StructuredAddress>({ ...EMPTY_ADDRESS });

  const [novoAluno, setNovoAluno] = useState({
    nome: '',
    dataNascimento: '',
    escolaId: '',
    tipoResponsabilidade: 'Financeiro',
  });
  const [usarMesmoEndereco, setUsarMesmoEndereco] = useState(false);
  const [alunoAddress, setAlunoAddress] = useState<StructuredAddress>({ ...EMPTY_ADDRESS });

  const [arquivoPdf, setArquivoPdf] = useState<File | null>(null);
  const [removendoPdf, setRemovendoPdf] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    setCarregando(true);

    Promise.all([
      apiFetch<Aluno[]>('/alunos'),
      apiFetch<Responsavel[]>('/responsaveis'),
      apiFetch<Escola[]>('/escolas'),
      apiFetch<Rota[]>('/rotas'),
      editandoId !== null ? apiFetch<Contrato[]>('/contratos') : Promise.resolve([] as Contrato[]),
    ])
      .then(([a, r, e, rt, contratosLista]) => {
        if (!ativo) return;
        setAlunos(a);
        setResponsaveis(r);
        setEscolas(e);
        setRotas(rt);

        if (e.length > 0) {
          setNovoAluno((prev) => ({ ...prev, escolaId: prev.escolaId || String(e[0].id) }));
        }

        if (editandoId !== null) {
          const c = contratosLista.find((item) => item.id === editandoId);
          if (!c) {
            setErro('Contrato não encontrado.');
            setCarregando(false);
            return;
          }

          const rotaDoContrato = c.rotaId ? rt.find((item) => item.id === c.rotaId) : undefined;
          const paradaAtual = rotaDoContrato?.paradas?.find((p) => p.alunoId === c.alunoId);
          const alocacaoAtual = rotaDoContrato?.alunos.find((ar) => ar.alunoId === c.alunoId);
          const alunoAtual = a.find((al) => al.id === c.alunoId);

          if (paradaAtual?.endereco || alocacaoAtual?.enderecoEmbarque) {
            setEnderecoEmbarqueManual(true);
          }

          setDocumentoAtualUrl(c.documentoUrl || null);
          setForm({
            alunoId: String(c.alunoId),
            responsavelId: String(c.responsavelId),
            rotaId: c.rotaId ? String(c.rotaId) : '',
            valorMensal: String(c.valorMensal),
            dataInicio: c.dataInicio ? c.dataInicio.slice(0, 10) : getTodayIso(),
            dataFim: c.dataFim ? c.dataFim.slice(0, 10) : addMonthsToIso(getTodayIso(), 6),
            semestre: c.semestre || sugerirSemestreIso(c.dataInicio ? c.dataInicio.slice(0, 10) : getTodayIso()),
            status: c.status,
            linkAssinatura: c.linkAssinatura || '',
            horarioEmbarqueEstimado: paradaAtual?.horarioEstimado || alocacaoAtual?.horarioEmbarqueEstimado || '06:30',
            enderecoEmbarque: paradaAtual?.endereco || alocacaoAtual?.enderecoEmbarque || alunoAtual?.endereco || '',
          });
        }

        setCarregando(false);
      })
      .catch((err: any) => {
        if (!ativo) return;
        setErro(err?.message || 'Erro ao carregar dados para o contrato.');
        setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [editandoId]);

  const selectedResponsavel = useMemo(
    () => responsaveis.find((r) => String(r.id) === form.responsavelId) || null,
    [responsaveis, form.responsavelId],
  );

  const selectedAluno = useMemo(
    () => alunos.find((a) => String(a.id) === form.alunoId) || null,
    [alunos, form.alunoId],
  );

  const selectedRota = useMemo(
    () => rotas.find((r) => String(r.id) === form.rotaId) || null,
    [rotas, form.rotaId],
  );

  const resolvedRespAddressString = useMemo(() => {
    if (respMode === 'novo') return formatStructuredAddress(respAddress);
    return selectedResponsavel?.endereco || '';
  }, [respMode, respAddress, selectedResponsavel]);

  const resolvedAlunoAddressString = useMemo(() => {
    if (alunoMode === 'existente') {
      return selectedAluno?.endereco || '';
    }
    if (usarMesmoEndereco) {
      return resolvedRespAddressString;
    }
    return formatStructuredAddress(alunoAddress);
  }, [alunoMode, selectedAluno, usarMesmoEndereco, resolvedRespAddressString, alunoAddress]);

  useEffect(() => {
    if (usarMesmoEndereco && respMode === 'novo') {
      setAlunoAddress({ ...respAddress });
    }
  }, [usarMesmoEndereco, respMode, respAddress]);

  useEffect(() => {
    if (!enderecoEmbarqueManual) {
      setForm((prev) => ({ ...prev, enderecoEmbarque: resolvedAlunoAddressString }));
    }
  }, [resolvedAlunoAddressString, enderecoEmbarqueManual]);

  function handleDataInicioChange(novaDataInicio: string) {
    setForm((prev) => ({
      ...prev,
      dataInicio: novaDataInicio,
      dataFim: addMonthsToIso(novaDataInicio, 6) || prev.dataFim,
      semestre: sugerirSemestreIso(novaDataInicio) || prev.semestre,
    }));
  }

  const valorMensalNum = Number(form.valorMensal);
  const valorMensalValido = !Number.isNaN(valorMensalNum) && valorMensalNum > 0 ? valorMensalNum : 0;
  const valorTotalSemestral = Number((valorMensalValido * 6).toFixed(2));

  const rotaLotada = useMemo(() => {
    if (!selectedRota) return false;
    const alunoJaNaRota =
      alunoMode === 'existente' &&
      selectedAluno &&
      (selectedRota.paradas?.some((p) => p.alunoId === selectedAluno.id) ||
        selectedRota.alunos.some((ar) => ar.alunoId === selectedAluno.id));
    if (alunoJaNaRota) return false;
    const paradas = selectedRota.paradas || [];
    if (paradas.length === 0) {
      return selectedRota.alunos.length >= selectedRota.van.quantidadeLugares;
    }
    const ocupacaoFinal = paradas[paradas.length - 1].ocupacaoAposParada;
    return selectedRota.sentido === 'Volta'
      ? selectedRota.ocupacaoPico >= selectedRota.van.quantidadeLugares
      : ocupacaoFinal >= selectedRota.van.quantidadeLugares;
  }, [selectedRota, alunoMode, selectedAluno]);

  async function handleRemoverDocumentoAtual() {
    if (!isEditing || editandoId === null || !documentoAtualUrl) return;
    if (!window.confirm('Tem certeza que deseja remover o PDF anexado a este contrato?')) return;
    setErro('');
    try {
      setRemovendoPdf(true);
      await apiFetch(`/contratos/${editandoId}/documento`, { method: 'DELETE' });
      setDocumentoAtualUrl(null);
    } catch (err: any) {
      setErro(err?.message || 'Erro ao remover o PDF do contrato.');
    } finally {
      setRemovendoPdf(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro('');

    if (valorMensalValido <= 0) {
      setErro('Informe um valor mensal válido maior que zero.');
      return;
    }

    if (!isEditing && respMode === 'novo') {
      const cpfDigits = novoResp.cpf.replace(/\D/g, '');
      if (cpfDigits.length !== 11) {
        setErro('Informe um CPF válido com 11 dígitos para o responsável.');
        return;
      }
      const telDigits = novoResp.telefone.replace(/\D/g, '');
      if (telDigits.length < 10) {
        setErro('Informe um telefone válido com DDD para o responsável.');
        return;
      }
      if (!isStructuredAddressComplete(respAddress)) {
        setErro('Preencha o endereço completo (CEP válido, logradouro, número, bairro, cidade e UF) do responsável.');
        return;
      }
    } else if (!form.responsavelId) {
      setErro('Selecione um responsável contratante.');
      return;
    }

    if (!isEditing && alunoMode === 'novo') {
      if (!novoAluno.escolaId) {
        setErro('Selecione a escola do aluno.');
        return;
      }
      if (usarMesmoEndereco) {
        if (!resolvedRespAddressString.trim()) {
          setErro('Para usar o endereço do responsável, selecione um responsável ou preencha o endereço acima.');
          return;
        }
      } else if (!isStructuredAddressComplete(alunoAddress)) {
        setErro('Preencha o endereço completo (CEP válido, logradouro, número, bairro, cidade e UF) do aluno.');
        return;
      }
    } else if (!form.alunoId) {
      setErro('Selecione um aluno.');
      return;
    }

    if (rotaLotada && selectedRota) {
      setErro(`A rota "${selectedRota.nome}" já atingiu a capacidade máxima (${selectedRota.van.quantidadeLugares} lugares).`);
      return;
    }

    try {
      setSalvando(true);
      const fd = new FormData();

      if (!isEditing && respMode === 'novo') {
        fd.append(
          'novoResponsavel',
          JSON.stringify({
            nome: novoResp.nome.trim(),
            cpf: novoResp.cpf.replace(/\D/g, ''),
            telefone: novoResp.telefone.trim(),
            email: novoResp.email.trim() || null,
            endereco: formatStructuredAddress(respAddress),
          }),
        );
      } else {
        fd.append('responsavelId', form.responsavelId);
      }

      if (!isEditing && alunoMode === 'novo') {
        fd.append(
          'novoAluno',
          JSON.stringify({
            nome: novoAluno.nome.trim(),
            dataNascimento: novoAluno.dataNascimento,
            escolaId: Number(novoAluno.escolaId),
            endereco: resolvedAlunoAddressString,
            status: 'ativo',
          }),
        );
      } else {
        fd.append('alunoId', form.alunoId);
      }

      if (!isEditing) {
        fd.append('tipoResponsabilidade', novoAluno.tipoResponsabilidade.trim() || 'Financeiro');
      }

      fd.append('rotaId', form.rotaId);
      if (form.rotaId) {
        fd.append('horarioEmbarqueEstimado', form.horarioEmbarqueEstimado || '06:30');
        fd.append('enderecoEmbarque', form.enderecoEmbarque.trim() || resolvedAlunoAddressString);
      }

      fd.append('valorMensal', String(valorMensalValido));
      fd.append('dataInicio', form.dataInicio);
      fd.append('dataFim', form.dataFim);
      fd.append('semestre', form.semestre.trim() || sugerirSemestreIso(form.dataInicio));
      fd.append('status', form.status);
      fd.append('linkAssinatura', form.linkAssinatura.trim());
      if (arquivoPdf) fd.append('documento', arquivoPdf);

      if (isEditing && editandoId !== null) {
        await apiFetch(`/contratos/${editandoId}`, { method: 'PUT', body: fd });
      } else {
        await apiFetch('/contratos', { method: 'POST', body: fd });
      }

      navigate('/contratos');
    } catch (err: any) {
      setErro(err?.message || 'Erro ao salvar contrato.');
      setSalvando(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {isEditing
              ? 'Editar Contrato'
              : renovacao
                ? 'Renovar Contrato Semestral'
                : 'Novo Contrato'}
          </h1>
          <p className="page-subtitle">
            {isEditing
              ? 'Atualize os dados do contrato semestral, rota vinculada e documento.'
              : renovacao
                ? 'Confira os dados pré-preenchidos para o próximo ciclo de 6 meses.'
                : 'Cadastre um contrato semestral, incluindo responsável, aluno e alocação de rota.'}
          </p>
        </div>
        <Link to="/contratos" className="btn btn-secondary">
          Voltar para contratos
        </Link>
      </div>

      {renovacao && (
        <div className="alert-info" style={{ marginBottom: 16 }}>
          <span>
            Renovação semestral pré-preenchida a partir do contrato{' '}
            {renovacao.semestreAnterior ? `(${renovacao.semestreAnterior})` : 'anterior'}.
          </span>
        </div>
      )}

      {erro && <div className="alert-error">{erro}</div>}

      {carregando ? (
        <div className="card">Carregando dados do contrato...</div>
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* 1. Responsável Contratante */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h3 style={{ fontSize: 16 }}>1. Responsável Contratante</h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {isEditing
                    ? 'Responsável contratante vinculado ao contrato.'
                    : 'Selecione um responsável já cadastrado ou cadastre um novo diretamente aqui.'}
                </p>
              </div>
              {!isEditing && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${respMode === 'existente' ? 'btn-blue' : 'btn-secondary'}`}
                    onClick={() => setRespMode('existente')}
                  >
                    Selecionar existente
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${respMode === 'novo' ? 'btn-blue' : 'btn-secondary'}`}
                    onClick={() => setRespMode('novo')}
                  >
                    Cadastrar novo responsável
                  </button>
                </div>
              )}
            </div>

            {isEditing || respMode === 'existente' ? (
              <div className="form-group">
                <label className="form-label">Responsável contratante</label>
                <select
                  className="input-plain"
                  value={form.responsavelId}
                  onChange={(e) => setForm({ ...form, responsavelId: e.target.value })}
                  required
                >
                  <option value="">Selecione o responsável</option>
                  {responsaveis.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nome} • {formatTelefone(r.telefone)}
                    </option>
                  ))}
                </select>
                {selectedResponsavel && (
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                    Endereço cadastrado: {selectedResponsavel.endereco}
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Nome completo</label>
                    <input
                      className="input-plain"
                      placeholder="Nome completo do responsável"
                      value={novoResp.nome}
                      onChange={(e) => setNovoResp({ ...novoResp, nome: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">CPF (11 dígitos)</label>
                    <input
                      className="input-plain"
                      placeholder="000.000.000-00"
                      maxLength={14}
                      value={novoResp.cpf}
                      onChange={(e) => setNovoResp({ ...novoResp, cpf: formatCpf(e.target.value) })}
                      required
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Telefone / WhatsApp</label>
                    <input
                      className="input-plain"
                      placeholder="(19) 99999-9999"
                      maxLength={15}
                      value={novoResp.telefone}
                      onChange={(e) => setNovoResp({ ...novoResp, telefone: formatTelefone(e.target.value) })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">E-mail (opcional)</label>
                    <input
                      type="email"
                      className="input-plain"
                      placeholder="responsavel@email.com"
                      value={novoResp.email}
                      onChange={(e) => setNovoResp({ ...novoResp, email: e.target.value })}
                    />
                  </div>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, color: 'var(--text-muted)' }}>
                    Endereço do responsável (busca automática por CEP)
                  </div>
                  <StructuredAddressFields value={respAddress} onChange={setRespAddress} />
                </div>
              </div>
            )}
          </div>

          {/* 2. Aluno */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h3 style={{ fontSize: 16 }}>2. Aluno</h3>
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {isEditing
                    ? 'Aluno atendido por este contrato.'
                    : 'Selecione um aluno já cadastrado ou cadastre um novo aluno vinculado à escola e ao responsável.'}
                </p>
              </div>
              {!isEditing && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${alunoMode === 'existente' ? 'btn-blue' : 'btn-secondary'}`}
                    onClick={() => setAlunoMode('existente')}
                  >
                    Selecionar existente
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${alunoMode === 'novo' ? 'btn-blue' : 'btn-secondary'}`}
                    onClick={() => setAlunoMode('novo')}
                  >
                    Cadastrar novo aluno
                  </button>
                </div>
              )}
            </div>

            {isEditing || alunoMode === 'existente' ? (
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Aluno</label>
                  <select
                    className="input-plain"
                    value={form.alunoId}
                    onChange={(e) => setForm({ ...form, alunoId: e.target.value })}
                    required
                  >
                    <option value="">Selecione o aluno</option>
                    {alunos.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nome}{a.escola ? ` — ${a.escola.nome}` : ''}
                      </option>
                    ))}
                  </select>
                  {selectedAluno && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                      Endereço do aluno: {selectedAluno.endereco}
                    </div>
                  )}
                </div>

                {!isEditing && respMode === 'novo' && (
                  <div className="form-group">
                    <label className="form-label">Tipo de responsabilidade do vínculo</label>
                    <input
                      list="contrato-tipos-responsabilidade"
                      className="input-plain"
                      value={novoAluno.tipoResponsabilidade}
                      onChange={(e) => setNovoAluno({ ...novoAluno, tipoResponsabilidade: e.target.value })}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Nome completo do aluno</label>
                    <input
                      className="input-plain"
                      placeholder="Nome completo do aluno"
                      value={novoAluno.nome}
                      onChange={(e) => setNovoAluno({ ...novoAluno, nome: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Data de nascimento</label>
                    <input
                      type="date"
                      className="input-plain"
                      value={novoAluno.dataNascimento}
                      onChange={(e) => setNovoAluno({ ...novoAluno, dataNascimento: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Escola</label>
                    <select
                      className="input-plain"
                      value={novoAluno.escolaId}
                      onChange={(e) => setNovoAluno({ ...novoAluno, escolaId: e.target.value })}
                      required
                    >
                      <option value="">Selecione a escola</option>
                      {escolas.map((esc) => (
                        <option key={esc.id} value={esc.id}>{esc.nome}</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">Tipo de responsabilidade</label>
                    <input
                      list="contrato-tipos-responsabilidade"
                      className="input-plain"
                      placeholder="Ex.: Financeiro"
                      value={novoAluno.tipoResponsabilidade}
                      onChange={(e) => setNovoAluno({ ...novoAluno, tipoResponsabilidade: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>
                      Endereço do aluno (busca automática por CEP)
                    </span>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={usarMesmoEndereco}
                        onChange={(e) => setUsarMesmoEndereco(e.target.checked)}
                        style={{ width: 16, height: 16 }}
                      />
                      Usar o mesmo endereço do responsável
                    </label>
                  </div>

                  {usarMesmoEndereco && respMode === 'existente' ? (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--bright-snow)',
                        border: '1px solid var(--border)',
                        fontSize: 13,
                        color: selectedResponsavel ? 'var(--prussian-blue)' : 'var(--text-muted)',
                      }}
                    >
                      {selectedResponsavel
                        ? `Endereço copiado do responsável: ${selectedResponsavel.endereco}`
                        : 'Selecione um responsável contratante acima para copiar o endereço.'}
                    </div>
                  ) : (
                    <StructuredAddressFields
                      value={alunoAddress}
                      onChange={setAlunoAddress}
                      disabled={usarMesmoEndereco && respMode === 'novo'}
                    />
                  )}
                </div>
              </div>
            )}

            <datalist id="contrato-tipos-responsabilidade">
              <option value="Financeiro" />
              <option value="Responsável legal" />
              <option value="Contato de emergência" />
              <option value="Outro" />
            </datalist>
          </div>

          {/* 3. Ciclo Semestral, Rota e Valores */}
          <div className="card">
            <h3 style={{ fontSize: 16, marginBottom: 14 }}>3. Ciclo Semestral, Rota e Valores</h3>

            <div className="grid-4" style={{ marginBottom: 14 }}>
              <div className="form-group">
                <label className="form-label">Semestre</label>
                <input
                  className="input-plain"
                  placeholder="Ex.: 2026/2"
                  value={form.semestre}
                  onChange={(e) => setForm({ ...form, semestre: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Data de início</label>
                <input
                  type="date"
                  className="input-plain"
                  value={form.dataInicio}
                  onChange={(e) => handleDataInicioChange(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Data de término (6 meses)</label>
                <input
                  type="date"
                  className="input-plain"
                  value={form.dataFim}
                  onChange={(e) => setForm({ ...form, dataFim: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Valor mensal (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="input-plain"
                  placeholder="Ex.: 350.00"
                  value={form.valorMensal}
                  onChange={(e) => setForm({ ...form, valorMensal: e.target.value })}
                  required
                />
              </div>
            </div>

            {/* Resumo Financeiro ao Vivo */}
            <div
              style={{
                background: 'var(--blue-soft)',
                border: '1px solid rgba(37, 99, 235, 0.28)',
                borderRadius: 'var(--radius-md)',
                padding: '16px 18px',
                marginBottom: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 16,
              }}
            >
              <div>
                <div style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', color: 'var(--royal-blue)', letterSpacing: '0.04em' }}>
                  Resumo Financeiro Semestral ({form.semestre || '6 meses'})
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
                  {isEditing
                    ? 'O valor total do contrato é calculado automaticamente com base em 6 meses.'
                    : 'Ao salvar, serão geradas automaticamente 6 mensalidades marcadas como pagas por padrão.'}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Valor Mensal</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--oxford-navy)' }}>
                    {formatCurrencyBrl(valorMensalValido)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Valor Total do Contrato (6 meses)</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--royal-blue)' }}>
                    {formatCurrencyBrl(valorTotalSemestral)}
                  </div>
                </div>
              </div>
            </div>

            {/* Rota e Embarque */}
            <div className="grid-3" style={{ marginBottom: form.rotaId ? 12 : 16 }}>
              <div className="form-group">
                <label className="form-label">Rota (opcional — já aloca o aluno)</label>
                <select
                  className="input-plain"
                  value={form.rotaId}
                  onChange={(e) => setForm({ ...form, rotaId: e.target.value })}
                >
                  <option value="">Sem rota vinculada</option>
                  {rotas.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nome} ({r.turno} • Pico {r.ocupacaoPico ?? r.alunos.length}/{r.van.quantidadeLugares} vagas)
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="input-plain"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  <option value="pendente">Pendente</option>
                  <option value="enviado">Enviado</option>
                  <option value="assinado">Assinado</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Link para assinatura (opcional)</label>
                <input
                  className="input-plain"
                  placeholder="https://..."
                  value={form.linkAssinatura}
                  onChange={(e) => setForm({ ...form, linkAssinatura: e.target.value })}
                />
              </div>
            </div>

            {form.rotaId && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bright-snow)',
                  border: '1px solid var(--border)',
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
                  Dados de embarque na rota selecionada
                </div>
                {rotaLotada && selectedRota && (
                  <div className="alert-error" style={{ marginBottom: 10 }}>
                    Atenção: a rota {selectedRota.nome} atingiu a capacidade máxima ({selectedRota.van.quantidadeLugares} lugares).
                  </div>
                )}
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Horário estimado de embarque</label>
                    <input
                      type="time"
                      className="input-plain"
                      value={form.horarioEmbarqueEstimado}
                      onChange={(e) => setForm({ ...form, horarioEmbarqueEstimado: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Endereço de embarque</label>
                    <input
                      className="input-plain"
                      placeholder="Endereço de embarque do aluno"
                      value={form.enderecoEmbarque}
                      onChange={(e) => {
                        setEnderecoEmbarqueManual(true);
                        setForm({ ...form, enderecoEmbarque: e.target.value });
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 16 }}>
              <label className="form-label">Documento PDF (opcional)</label>
              {documentoAtualUrl && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--bright-snow)',
                    marginBottom: 8,
                  }}
                >
                  <a
                    href={`${BASE_UPLOAD_URL}${documentoAtualUrl}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: 13, fontWeight: 600 }}
                  >
                    Abrir PDF ↗
                  </a>
                  {isEditing && editandoId !== null && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={removendoPdf}
                      onClick={handleRemoverDocumentoAtual}
                    >
                      <IconTrash size={14} />
                      <span>{removendoPdf ? 'Removendo...' : 'Remover PDF'}</span>
                    </button>
                  )}
                </div>
              )}
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => setArquivoPdf(e.target.files?.[0] || null)}
                style={{ fontSize: 13, paddingTop: 4 }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button type="submit" className="btn btn-primary" disabled={salvando}>
                {salvando
                  ? 'Salvando...'
                  : isEditing
                    ? 'Salvar alterações'
                    : renovacao
                      ? 'Confirmar renovação (6 meses)'
                      : 'Salvar contrato'}
              </button>
              <Link to="/contratos" className="btn btn-secondary">
                Cancelar
              </Link>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
