import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Responsavel } from '../types';
import {
  EMPTY_ADDRESS,
  formatStructuredAddress,
  isStructuredAddressComplete,
  parseStructuredAddress,
  StructuredAddress,
  StructuredAddressFields,
} from '../components/StructuredAddressFields';
import { formatCpf, formatTelefone } from '../utils/formatters';

export const ResponsavelForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const editandoId = id ? Number(id) : null;

  const [form, setForm] = useState({ nome: '', cpf: '', telefone: '', email: '' });
  const [address, setAddress] = useState<StructuredAddress>({ ...EMPTY_ADDRESS });
  const [carregando, setCarregando] = useState(isEditing);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!editandoId) return;
    let ativo = true;
    setCarregando(true);
    apiFetch<Responsavel[]>('/responsaveis')
      .then((lista) => {
        if (!ativo) return;
        const resp = lista.find((item) => item.id === editandoId);
        if (!resp) {
          setErro('Responsável não encontrado.');
          setCarregando(false);
          return;
        }
        setForm({
          nome: resp.nome,
          cpf: formatCpf(resp.cpf),
          telefone: formatTelefone(resp.telefone),
          email: resp.email ?? '',
        });
        setAddress(parseStructuredAddress(resp.endereco));
        setCarregando(false);
      })
      .catch((err: any) => {
        if (!ativo) return;
        setErro(err?.message || 'Erro ao carregar responsável.');
        setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [editandoId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro('');

    const cpfDigits = form.cpf.replace(/\D/g, '');
    if (cpfDigits.length !== 11) {
      setErro('Informe um CPF válido com 11 dígitos.');
      return;
    }

    const telDigits = form.telefone.replace(/\D/g, '');
    if (telDigits.length < 10) {
      setErro('Informe um telefone válido com DDD.');
      return;
    }

    if (!isStructuredAddressComplete(address)) {
      setErro('Preencha o endereço completo (CEP válido, logradouro, número, bairro, cidade e UF).');
      return;
    }

    const payload = {
      nome: form.nome.trim(),
      cpf: cpfDigits,
      telefone: form.telefone.trim(),
      email: form.email.trim() || null,
      endereco: formatStructuredAddress(address),
    };

    try {
      setSalvando(true);
      if (editandoId !== null) {
        await apiFetch(`/responsaveis/${editandoId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/responsaveis', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      navigate('/responsaveis');
    } catch (err: any) {
      setErro(err?.message || 'Erro ao salvar responsável.');
      setSalvando(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEditing ? 'Editar Responsável' : 'Novo Responsável'}</h1>
          <p className="page-subtitle">
            {isEditing
              ? 'Atualize os dados de contato e endereço do responsável.'
              : 'Cadastre pais ou responsáveis financeiros e contatos de emergência.'}
          </p>
        </div>
        <Link to="/responsaveis" className="btn btn-secondary">
          Voltar para responsáveis
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      {carregando ? (
        <div className="card">Carregando dados do responsável...</div>
      ) : (
        <form className="card" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h3 style={{ fontSize: 16 }}>Dados do responsável</h3>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Nome completo</label>
              <input
                className="input-plain"
                placeholder="Nome completo"
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">CPF (11 dígitos)</label>
              <input
                className="input-plain"
                placeholder="000.000.000-00"
                maxLength={14}
                value={form.cpf}
                onChange={(e) => setForm({ ...form, cpf: formatCpf(e.target.value) })}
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
                value={form.telefone}
                onChange={(e) => setForm({ ...form, telefone: formatTelefone(e.target.value) })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">E-mail (opcional)</label>
              <input
                type="email"
                className="input-plain"
                placeholder="responsavel@email.com"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, color: 'var(--text-muted)' }}>
              Endereço (busca automática por CEP)
            </div>
            <StructuredAddressFields value={address} onChange={setAddress} />
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button type="submit" className="btn btn-primary" disabled={salvando}>
              {salvando ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Cadastrar responsável'}
            </button>
            <Link to="/responsaveis" className="btn btn-secondary">
              Cancelar
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};
