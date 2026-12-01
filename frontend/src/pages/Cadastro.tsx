import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Motorista } from '../types';
import { VehicleIdentificationFields } from '../components/VehicleIdentificationFields';
import { VehicleMaintenanceFields } from '../components/VehicleMaintenanceFields';
import { VehicleDocsFields } from '../components/VehicleDocsFields';
import { EscolaCombobox } from '../components/EscolaCombobox';
import { IconCheck } from '../components/Icons';
import { EscolaBase } from '../data/escolasIndaiatuba';
import { buscarCep, formatCep } from '../utils/escolaSearch';
import {
  getBirthDateBounds,
  getCnhValidityBounds,
  validateCnhValidityDate,
  validateDriverBirthDate,
} from '../utils/dateValidation';
import {
  calculateDatesFromPlate,
  calculateEstimatedIpvaFromFipe,
  parseCurrencyNumber,
} from '../utils/docsValidation';
import { parseKmNumber, validateMaintenanceKm } from '../utils/maintenanceValidation';
import { validatePlaca } from '../utils/vehicleValidation';

const UFS = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
const TURNOS = ['Manhã', 'Tarde', 'Noite', 'Integral'];

function formatarCpf(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

interface EscolaForm {
  nome: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
  horarioEntrada: string;
  horarioSaida: string;
  turnosAtendidos: string[];
}

const escolaVazia: EscolaForm = {
  nome: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: 'SP',
  horarioEntrada: '07:00',
  horarioSaida: '12:00',
  turnosAtendidos: ['Manhã'],
};

export const Cadastro: React.FC = () => {
  const [etapa, setEtapa] = useState<1 | 2 | 3>(1);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();

  // Etapa 1: Motorista em memória
  const [motorista, setMotorista] = useState({
    cpf: '',
    dataNascimento: '',
    nome: '',
    cnhValidade: '',
    telefone: '',
    email: '',
    senha: '',
    confirmarSenha: '',
  });

  // Etapa 2: Van em memória
  const [van, setVan] = useState({
    placa: '',
    marca: '',
    modelo: '',
    valorFipe: '',
    ano: '2020',
    quantidadeLugares: '16',
    kmAtual: '',
    dataUltimaTrocaOleo: '',
    kmUltimaTrocaOleo: '',
    kmProximaTrocaOleo: '',
    dataUltimaVistoria: '',
    dataProximaVistoria: '',
    valorVistoria: '',
    ipvaIsento: false,
    dataVencimentoIpva: '',
    valorIpva: '',
    situacaoIpva: 'Quitado',
    dataVencimentoLicenciamento: '',
    valorLicenciamento: '',
    situacaoLicenciamento: 'Em dia',
  });
  const [ipvaManualOverride, setIpvaManualOverride] = useState(false);

  // Etapa 3: Lista de escolas em memória + escola atual em preenchimento
  const [escolasSalvas, setEscolasSalvas] = useState<EscolaForm[]>([]);
  const [escolaAtual, setEscolaAtual] = useState<EscolaForm>({ ...escolaVazia });
  const [cepLoading, setCepLoading] = useState(false);
  const cepTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Auto-fill from local escola database */
  function handleSelectEscolaLocal(escola: EscolaBase) {
    setEscolaAtual((prev) => ({
      ...prev,
      nome: escola.nome,
      cep: escola.cep,
      logradouro: escola.logradouro,
      numero: escola.numero,
      bairro: escola.bairro,
      cidade: escola.cidade,
      uf: escola.uf,
    }));
  }

  /** CEP mask + ViaCEP auto-lookup for Etapa 3 */
  async function handleEscolaCepChange(raw: string) {
    const masked = formatCep(raw);
    setEscolaAtual((prev) => ({ ...prev, cep: masked }));
    const digits = masked.replace(/\D/g, '');
    if (digits.length === 8) {
      if (cepTimeout.current) clearTimeout(cepTimeout.current);
      cepTimeout.current = setTimeout(async () => {
        setCepLoading(true);
        const result = await buscarCep(digits);
        setCepLoading(false);
        if (result) {
          setEscolaAtual((prev) => ({
            ...prev,
            logradouro: result.logradouro || prev.logradouro,
            bairro: result.bairro || prev.bairro,
            cidade: result.cidade || prev.cidade,
            uf: result.uf || prev.uf,
          }));
        }
      }, 400);
    }
  }

  const progresso = etapa === 1 ? 33 : etapa === 2 ? 67 : 100;
  const birthBounds = getBirthDateBounds();
  const cnhBounds = getCnhValidityBounds(motorista.dataNascimento);

  function avancarEtapa1(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    const birthErro = validateDriverBirthDate(motorista.dataNascimento);
    if (birthErro) {
      setErro(birthErro);
      return;
    }
    const cnhErro = validateCnhValidityDate(motorista.cnhValidade, motorista.dataNascimento);
    if (cnhErro) {
      setErro(cnhErro);
      return;
    }
    if (motorista.senha !== motorista.confirmarSenha) {
      setErro('As senhas informadas não coincidem.');
      return;
    }
    setEtapa(2);
  }

  function updateVanFields(updates: Partial<typeof van>) {
    if (updates.ipvaIsento === false) {
      setIpvaManualOverride(false);
    } else if (updates.valorIpva !== undefined && !updates.ipvaIsento) {
      setIpvaManualOverride(true);
    }

    setVan((prev) => {
      const next = { ...prev, ...updates };
      if (updates.placa !== undefined) {
        const docDates = calculateDatesFromPlate(
          next.placa,
          next.situacaoIpva,
          next.situacaoLicenciamento,
        );
        if (!next.ipvaIsento) {
          next.dataVencimentoIpva = docDates.dataVencimentoIpva;
        }
        next.dataVencimentoLicenciamento = docDates.dataVencimentoLicenciamento;
      }
      if (updates.valorFipe !== undefined && !next.ipvaIsento && !ipvaManualOverride) {
        next.valorIpva = calculateEstimatedIpvaFromFipe(next.valorFipe);
      }
      return next;
    });
  }

  function avancarEtapa2(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    const placaErro = validatePlaca(van.placa);
    if (placaErro) {
      setErro(placaErro);
      return;
    }
    if (!van.marca.trim() || !van.modelo.trim()) {
      setErro('Informe a marca e o modelo do veículo.');
      return;
    }
    const manutencaoErro = validateMaintenanceKm(van);
    if (manutencaoErro) {
      setErro(manutencaoErro);
      return;
    }
    if ((!van.ipvaIsento && !van.dataVencimentoIpva) || !van.dataVencimentoLicenciamento) {
      setErro('Informe uma placa válida para calcular os vencimentos de IPVA e licenciamento.');
      return;
    }
    setEtapa(3);
  }

  function toggleTurno(turno: string) {
    setEscolaAtual((prev) => ({
      ...prev,
      turnosAtendidos: prev.turnosAtendidos.includes(turno)
        ? prev.turnosAtendidos.filter((t) => t !== turno)
        : [...prev.turnosAtendidos, turno],
    }));
  }

  function adicionarOutraEscola() {
    if (!escolaAtual.nome || !escolaAtual.logradouro || !escolaAtual.cidade) {
      setErro('Preencha os campos obrigatórios da escola atual antes de adicionar outra.');
      return;
    }
    setErro('');
    setEscolasSalvas((prev) => [...prev, escolaAtual]);
    setEscolaAtual({ ...escolaVazia });
  }

  async function concluirCadastro(e: React.FormEvent) {
    e.preventDefault();
    setErro('');

    const listaFinal = [...escolasSalvas];
    if (escolaAtual.nome.trim()) {
      listaFinal.push(escolaAtual);
    }

    if (listaFinal.length === 0) {
      setErro('Informe pelo menos uma escola atendida.');
      return;
    }

    setEnviando(true);
    try {
      const payload = {
        motorista: {
          nome: motorista.nome,
          cpf: motorista.cpf,
          dataNascimento: motorista.dataNascimento,
          telefone: motorista.telefone,
          email: motorista.email,
          senha: motorista.senha,
          cnhValidade: motorista.cnhValidade,
        },
        van: {
          ...van,
          placa: van.placa.trim().toUpperCase(),
          marca: van.marca.trim(),
          modelo: van.modelo.trim(),
          ano: Number(van.ano),
          quantidadeLugares: Number(van.quantidadeLugares),
          valorFipe: parseCurrencyNumber(van.valorFipe),
          kmAtual: parseKmNumber(van.kmAtual) ?? 0,
          kmUltimaTrocaOleo: parseKmNumber(van.kmUltimaTrocaOleo),
          kmProximaTrocaOleo: parseKmNumber(van.kmProximaTrocaOleo) ?? 0,
          valorVistoria: parseCurrencyNumber(van.valorVistoria),
          ipvaIsento: van.ipvaIsento,
          dataVencimentoIpva: van.ipvaIsento ? null : van.dataVencimentoIpva,
          valorIpva: van.ipvaIsento ? 0 : parseCurrencyNumber(van.valorIpva),
          situacaoIpva: van.ipvaIsento ? 'Isento' : van.situacaoIpva,
          valorLicenciamento: parseCurrencyNumber(van.valorLicenciamento),
          dataUltimaTrocaOleo: van.dataUltimaTrocaOleo || null,
          dataUltimaVistoria: van.dataUltimaVistoria || null,
          dataProximaVistoria: van.dataProximaVistoria || null,
        },
        escolas: listaFinal,
      };

      const res = await apiFetch<{ token: string; motorista: Motorista }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      loginSuccess(res.token, res.motorista);
      navigate('/');
    } catch (err: any) {
      setErro(err.message);
    } finally {
      setEnviando(false);
    }
  }

  const subtituloBreadcrumb =
    etapa === 1 ? 'Cadastro / Motorista' : etapa === 2 ? 'Cadastro / Veículo' : 'Cadastro / Escola';
  const tituloTopo =
    etapa === 1 ? 'Cadastro do motorista' : etapa === 2 ? 'Cadastro do veículo' : 'Cadastro de escola';

  return (
    <div className="cadastro-wrapper">
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        {/* Cabeçalho */}
        <div className="cadastro-header">
          <div className="cadastro-spacer" />
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: 'var(--amber-text)', fontSize: 12, fontWeight: 700 }}>{subtituloBreadcrumb}</div>
            <h1 style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{tituloTopo}</h1>
            <p style={{ fontSize: 14, color: 'var(--text-muted)' }}>
              Preencha os dados abaixo para configurar sua operação no TioTio.
            </p>
          </div>
          <span className="badge badge-amber" style={{ background: 'var(--surface)', border: '1px solid var(--border)', flexShrink: 0 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--golden-amber)' }} />
            Etapa {etapa} de 3
          </span>
        </div>

        <div className="card cadastro-card">
          {/* Barra de progresso 33% / 67% / 100% */}
          <div style={{ marginBottom: 26 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              <span>Progresso do cadastro</span>
              <span style={{ color: 'var(--amber-text)' }}>{progresso}%</span>
            </div>
            <div style={{ height: 6, background: 'var(--border)', borderRadius: 999, overflow: 'hidden' }}>
              <div
                style={{
                  width: `${progresso}%`,
                  height: '100%',
                  background: 'var(--golden-amber)',
                  transition: 'width 0.25s ease',
                }}
              />
            </div>
          </div>

          {erro && <div className="alert-error">{erro}</div>}

          {/* ETAPA 1: MOTORISTA */}
          {etapa === 1 && (
            <form onSubmit={avancarEtapa1} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">CPF</label>
                  <input
                    className="input-plain"
                    placeholder="000.000.000-00"
                    inputMode="numeric"
                    maxLength={14}
                    value={motorista.cpf}
                    onChange={(e) => setMotorista({ ...motorista, cpf: formatarCpf(e.target.value) })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Data de nascimento</label>
                  <input
                    type="date"
                    className="input-plain"
                    min={birthBounds.min}
                    max={birthBounds.max}
                    value={motorista.dataNascimento}
                    onChange={(e) => setMotorista({ ...motorista, dataNascimento: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Nome completo</label>
                <input
                  className="input-plain"
                  placeholder="Como aparece no documento"
                  value={motorista.nome}
                  onChange={(e) => setMotorista({ ...motorista, nome: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Validade da CNH</label>
                <input
                  type="date"
                  className="input-plain"
                  min={cnhBounds.min}
                  max={cnhBounds.max}
                  value={motorista.cnhValidade}
                  onChange={(e) => setMotorista({ ...motorista, cnhValidade: e.target.value })}
                  required
                />
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Telefone</label>
                  <input
                    className="input-plain"
                    placeholder="(00) 00000-0000"
                    value={motorista.telefone}
                    onChange={(e) => setMotorista({ ...motorista, telefone: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">E-mail</label>
                  <input
                    type="email"
                    className="input-plain"
                    placeholder="seuemail@exemplo.com"
                    value={motorista.email}
                    onChange={(e) => setMotorista({ ...motorista, email: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Senha</label>
                  <input
                    type="password"
                    className="input-plain"
                    placeholder="Crie uma senha (mín. 6 caracteres)"
                    value={motorista.senha}
                    onChange={(e) => setMotorista({ ...motorista, senha: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Confirmar senha</label>
                  <input
                    type="password"
                    className="input-plain"
                    placeholder="Digite a senha novamente"
                    value={motorista.confirmarSenha}
                    onChange={(e) => setMotorista({ ...motorista, confirmarSenha: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
                <Link to="/login" className="btn btn-secondary">Voltar ao login</Link>
                <button type="submit" className="btn btn-primary">Continuar →</button>
              </div>
            </form>
          )}

          {/* ETAPA 2: VEÍCULO */}
          {etapa === 2 && (
            <form onSubmit={avancarEtapa2} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div className="form-section">
                <h3 className="form-section-title">Identificação</h3>
                <VehicleIdentificationFields
                  values={van}
                  onChange={updateVanFields}
                />
              </div>

              <div className="form-section">
                <h3 className="form-section-title">Manutenção</h3>
                <VehicleMaintenanceFields
                  values={van}
                  onChange={updateVanFields}
                />
              </div>

              <div className="form-section">
                <h3 className="form-section-title">Vistorias e Documentação</h3>
                <VehicleDocsFields
                  values={van}
                  onChange={updateVanFields}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEtapa(1)}>Voltar</button>
                <button type="submit" className="btn btn-primary">Continuar →</button>
              </div>
            </form>
          )}

          {/* ETAPA 3: ESCOLAS (TRANSAÇÃO ÚNICA NO FINAL) */}
          {etapa === 3 && (
            <form onSubmit={concluirCadastro} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {escolasSalvas.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {escolasSalvas.map((esc, idx) => (
                    <span key={idx} className="badge badge-green">
                      <IconCheck size={13} />
                      {esc.nome} ({esc.cidade}/{esc.uf})
                    </span>
                  ))}
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Nome da escola</label>
                <EscolaCombobox
                  value={escolaAtual.nome}
                  onChange={(nome) => setEscolaAtual((prev) => ({ ...prev, nome }))}
                  onSelectEscola={handleSelectEscolaLocal}
                  required={escolasSalvas.length === 0}
                  placeholder="Ex.: Colégio Santa Clara"
                />
              </div>

              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">
                    CEP{cepLoading && <span style={{ marginLeft: 6, fontSize: 12, color: 'var(--text-muted)' }}>Consultando...</span>}
                  </label>
                  <input className="input-plain" placeholder="00000-000" maxLength={9} value={escolaAtual.cep} onChange={(e) => handleEscolaCepChange(e.target.value)} required={escolasSalvas.length === 0} />
                </div>
                <div className="form-group">
                  <label className="form-label">Logradouro</label>
                  <input className="input-plain" placeholder="Rua, avenida ou praça" value={escolaAtual.logradouro} onChange={(e) => setEscolaAtual({ ...escolaAtual, logradouro: e.target.value })} required={escolasSalvas.length === 0} />
                </div>
                <div className="form-group">
                  <label className="form-label">Número</label>
                  <input className="input-plain" placeholder="Ex.: 120" value={escolaAtual.numero} onChange={(e) => setEscolaAtual({ ...escolaAtual, numero: e.target.value })} required={escolasSalvas.length === 0} />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Complemento (opcional)</label>
                  <input className="input-plain" placeholder="Bloco, unidade ou referência" value={escolaAtual.complemento} onChange={(e) => setEscolaAtual({ ...escolaAtual, complemento: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Bairro</label>
                  <input className="input-plain" placeholder="Ex.: Centro" value={escolaAtual.bairro} onChange={(e) => setEscolaAtual({ ...escolaAtual, bairro: e.target.value })} required={escolasSalvas.length === 0} />
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Cidade</label>
                  <input className="input-plain" placeholder="Ex.: Indaiatuba" value={escolaAtual.cidade} onChange={(e) => setEscolaAtual({ ...escolaAtual, cidade: e.target.value })} required={escolasSalvas.length === 0} />
                </div>
                <div className="form-group">
                  <label className="form-label">Estado (UF)</label>
                  <select className="input-plain" value={escolaAtual.uf} onChange={(e) => setEscolaAtual({ ...escolaAtual, uf: e.target.value })}>
                    {UFS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Horário de entrada</label>
                  <input type="time" className="input-plain" value={escolaAtual.horarioEntrada} onChange={(e) => setEscolaAtual({ ...escolaAtual, horarioEntrada: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Horário de saída</label>
                  <input type="time" className="input-plain" value={escolaAtual.horarioSaida} onChange={(e) => setEscolaAtual({ ...escolaAtual, horarioSaida: e.target.value })} />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Turnos atendidos</label>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  {TURNOS.map((turno) => (
                    <label
                      key={turno}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        border: '1px solid var(--border)',
                        padding: '10px 16px',
                        borderRadius: 'var(--radius-md)',
                        cursor: 'pointer',
                        fontSize: 14,
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={escolaAtual.turnosAtendidos.includes(turno)}
                        onChange={() => toggleTurno(turno)}
                      />
                      {turno}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <button type="button" className="btn btn-outline-amber" onClick={adicionarOutraEscola}>
                  + Salvar e adicionar outra escola
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, flexWrap: 'wrap', gap: 10 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEtapa(2)}>Voltar</button>
                <button type="submit" className="btn btn-primary" disabled={enviando}>
                  {enviando ? (
                    'Criando conta...'
                  ) : (
                    <>
                      <span>Concluir cadastro</span>
                      <IconCheck size={16} />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
