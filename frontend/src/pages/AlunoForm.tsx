import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Escola } from '../types';

export const AlunoForm: React.FC = () => {
  const navigate = useNavigate();
  const [escolas, setEscolas] = useState<Escola[]>([]);
  const [form, setForm] = useState({
    nome: '',
    dataNascimento: '',
    endereco: '',
    escolaId: '',
    status: 'ativo',
  });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    apiFetch<Escola[]>('/escolas')
      .then((lista) => {
        setEscolas(lista);
        if (lista.length > 0) {
          setForm((prev) => ({ ...prev, escolaId: prev.escolaId || String(lista[0].id) }));
        }
      })
      .catch((err: any) => setErro(err?.message || 'Erro ao carregar escolas.'));
  }, []);

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    try {
      setSalvando(true);
      await apiFetch('/alunos', { method: 'POST', body: JSON.stringify(form) });
      navigate('/alunos');
    } catch (err: any) {
      setErro(err?.message || 'Erro ao cadastrar aluno.');
      setSalvando(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Novo Aluno</h1>
          <p className="page-subtitle">Cadastre um estudante e vincule à escola atendida.</p>
        </div>
        <Link to="/alunos" className="btn btn-secondary">
          Voltar para alunos
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      <form className="card" onSubmit={handleCriar}>
        <h3 style={{ fontSize: 16, marginBottom: 14 }}>Dados do aluno</h3>

        <div className="grid-2" style={{ marginBottom: 12 }}>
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
            <label className="form-label">Data de nascimento</label>
            <input
              type="date"
              className="input-plain"
              value={form.dataNascimento}
              onChange={(e) => setForm({ ...form, dataNascimento: e.target.value })}
              required
            />
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div className="form-group">
            <label className="form-label">Endereço de embarque</label>
            <input
              className="input-plain"
              placeholder="Endereço de embarque"
              value={form.endereco}
              onChange={(e) => setForm({ ...form, endereco: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Escola</label>
            <select
              className="input-plain"
              value={form.escolaId}
              onChange={(e) => setForm({ ...form, escolaId: e.target.value })}
              required
            >
              <option value="">Selecione a escola</option>
              {escolas.map((esc) => (
                <option key={esc.id} value={esc.id}>{esc.nome}</option>
              ))}
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button type="submit" className="btn btn-primary" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Cadastrar aluno'}
          </button>
          <Link to="/alunos" className="btn btn-secondary">
            Cancelar
          </Link>
        </div>
      </form>
    </div>
  );
};
