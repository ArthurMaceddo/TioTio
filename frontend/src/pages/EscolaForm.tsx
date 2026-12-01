import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Escola } from '../types';
import { EscolaCombobox } from '../components/EscolaCombobox';
import { EscolaBase } from '../data/escolasIndaiatuba';
import { buscarCep, formatCep } from '../utils/escolaSearch';

const FORM_VAZIO = {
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
  turnosAtendidos: ['Manhã'] as string[],
};

export const EscolaForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const editandoId = id ? Number(id) : null;

  const [cepLoading, setCepLoading] = useState(false);
  const [form, setForm] = useState({ ...FORM_VAZIO });
  const [carregando, setCarregando] = useState(isEditing);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const cepTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (cepTimeout.current) clearTimeout(cepTimeout.current);
    };
  }, []);

  useEffect(() => {
    if (!editandoId) return;
    let ativo = true;
    setCarregando(true);
    apiFetch<Escola[]>('/escolas')
      .then((lista) => {
        if (!ativo) return;
        const esc = lista.find((item) => item.id === editandoId);
        if (!esc) {
          setErro('Escola não encontrada.');
          setCarregando(false);
          return;
        }
        setForm({
          nome: esc.nome,
          cep: esc.cep ?? '',
          logradouro: esc.logradouro,
          numero: esc.numero,
          complemento: esc.complemento ?? '',
          bairro: esc.bairro,
          cidade: esc.cidade,
          uf: esc.uf,
          horarioEntrada: esc.horarioEntrada,
          horarioSaida: esc.horarioSaida,
          turnosAtendidos: esc.turnosAtendidos ?? ['Manhã'],
        });
        setCarregando(false);
      })
      .catch((err: any) => {
        if (!ativo) return;
        setErro(err?.message || 'Erro ao carregar escola.');
        setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [editandoId]);

  function handleSelectEscola(escola: EscolaBase) {
    setForm((prev) => ({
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

  async function handleCepChange(raw: string) {
    const masked = formatCep(raw);
    setForm((prev) => ({ ...prev, cep: masked }));

    const digits = masked.replace(/\D/g, '');
    if (digits.length === 8) {
      if (cepTimeout.current) clearTimeout(cepTimeout.current);
      cepTimeout.current = setTimeout(async () => {
        setCepLoading(true);
        const result = await buscarCep(digits);
        setCepLoading(false);
        if (result) {
          setForm((prev) => ({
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    try {
      setSalvando(true);
      if (editandoId !== null) {
        await apiFetch(`/escolas/${editandoId}`, { method: 'PUT', body: JSON.stringify(form) });
      } else {
        await apiFetch('/escolas', { method: 'POST', body: JSON.stringify(form) });
      }
      navigate('/escolas');
    } catch (err: any) {
      setErro(err?.message || 'Erro ao salvar escola.');
      setSalvando(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEditing ? 'Editar Escola' : 'Nova Escola'}</h1>
          <p className="page-subtitle">
            {isEditing
              ? 'Atualize endereço e horários da instituição de ensino.'
              : 'Cadastre uma instituição de ensino atendida pelo transporte escolar.'}
          </p>
        </div>
        <Link to="/escolas" className="btn btn-secondary">
          Voltar para escolas
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      {carregando ? (
        <div className="card">Carregando dados da escola...</div>
      ) : (
        <form className="card" onSubmit={handleSubmit}>
          <h3 style={{ fontSize: 16, marginBottom: 12 }}>
            {isEditing ? 'Editar Escola' : 'Nova Escola'}
            {isEditing && form.nome && (
              <span style={{ fontWeight: 400, fontSize: 13, color: 'var(--text-muted)', marginLeft: 8 }}>
                — {form.nome}
              </span>
            )}
          </h3>

          <div className="form-group" style={{ marginBottom: 12 }}>
            <label className="form-label">Nome da escola</label>
            <EscolaCombobox
              value={form.nome}
              onChange={(nome) => setForm((prev) => ({ ...prev, nome }))}
              onSelectEscola={handleSelectEscola}
              required
            />
          </div>

          <div className="grid-3" style={{ marginBottom: 12 }}>
            <div className="form-group">
              <label className="form-label">
                CEP{cepLoading && <span style={{ marginLeft: 6, fontSize: 12, color: 'var(--text-muted)' }}>Consultando...</span>}
              </label>
              <input
                className="input-plain"
                placeholder="00000-000"
                value={form.cep}
                onChange={(e) => handleCepChange(e.target.value)}
                maxLength={9}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Logradouro</label>
              <input
                className="input-plain"
                placeholder="Rua, avenida ou praça"
                value={form.logradouro}
                onChange={(e) => setForm({ ...form, logradouro: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Número</label>
              <input
                className="input-plain"
                placeholder="Ex.: 120"
                value={form.numero}
                onChange={(e) => setForm({ ...form, numero: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 12 }}>
            <div className="form-group">
              <label className="form-label">Complemento (opcional)</label>
              <input
                className="input-plain"
                placeholder="Bloco, unidade ou referência"
                value={form.complemento}
                onChange={(e) => setForm({ ...form, complemento: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Bairro</label>
              <input
                className="input-plain"
                placeholder="Ex.: Centro"
                value={form.bairro}
                onChange={(e) => setForm({ ...form, bairro: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 12 }}>
            <div className="form-group">
              <label className="form-label">Cidade</label>
              <input
                className="input-plain"
                placeholder="Ex.: Indaiatuba"
                value={form.cidade}
                onChange={(e) => setForm({ ...form, cidade: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">UF</label>
              <input
                className="input-plain"
                maxLength={2}
                placeholder="SP"
                value={form.uf}
                onChange={(e) => setForm({ ...form, uf: e.target.value.toUpperCase() })}
                required
              />
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: 16 }}>
            <div className="form-group">
              <label className="form-label">Horário de entrada</label>
              <input
                type="time"
                className="input-plain"
                value={form.horarioEntrada}
                onChange={(e) => setForm({ ...form, horarioEntrada: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Horário de saída</label>
              <input
                type="time"
                className="input-plain"
                value={form.horarioSaida}
                onChange={(e) => setForm({ ...form, horarioSaida: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button type="submit" className="btn btn-primary" disabled={salvando}>
              {salvando ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Cadastrar escola'}
            </button>
            <Link to="/escolas" className="btn btn-secondary">
              Cancelar
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};
