import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Van } from '../types';

export const GastoForm: React.FC = () => {
  const navigate = useNavigate();
  const [vans, setVans] = useState<Van[]>([]);
  const [form, setForm] = useState({
    vanId: '',
    tipo: 'combustivel',
    valor: '',
    data: new Date().toISOString().slice(0, 10),
    descricao: '',
    kmRegistrado: '',
  });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    apiFetch<Van[]>('/vans')
      .then((v) => {
        setVans(v);
        if (v.length > 0) {
          setForm((prev) => ({
            ...prev,
            vanId: prev.vanId || String(v[0].id),
            kmRegistrado: prev.kmRegistrado || String(v[0].kmAtual),
          }));
        }
      })
      .catch((err: any) => setErro(err?.message || 'Erro ao carregar veículos.'));
  }, []);

  async function handleCriar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    try {
      setSalvando(true);
      await apiFetch('/gastos', { method: 'POST', body: JSON.stringify(form) });
      navigate('/gastos');
    } catch (err: any) {
      setErro(err?.message || 'Erro ao registrar gasto.');
      setSalvando(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Novo Gasto</h1>
          <p className="page-subtitle">Registre um novo lançamento de combustível ou manutenção.</p>
        </div>
        <Link to="/gastos" className="btn btn-secondary">
          Voltar para gastos
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      <form className="card" onSubmit={handleCriar}>
        <h3 style={{ fontSize: 16, marginBottom: 14 }}>Dados do lançamento</h3>

        <div className="grid-3" style={{ marginBottom: 16 }}>
          <div className="form-group">
            <label className="form-label">Veículo</label>
            <select
              className="input-plain"
              value={form.vanId}
              onChange={(e) => {
                const selectedVan = vans.find((v) => String(v.id) === e.target.value);
                setForm({
                  ...form,
                  vanId: e.target.value,
                  kmRegistrado: selectedVan ? String(selectedVan.kmAtual) : form.kmRegistrado,
                });
              }}
              required
            >
              <option value="">Selecione o veículo</option>
              {vans.map((v) => (
                <option key={v.id} value={v.id}>{v.modelo} ({v.placa})</option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Tipo de gasto</label>
            <select
              className="input-plain"
              value={form.tipo}
              onChange={(e) => setForm({ ...form, tipo: e.target.value })}
            >
              <option value="combustivel">Combustível</option>
              <option value="manutencao">Manutenção</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Valor (R$)</label>
            <input
              type="number"
              step="0.01"
              className="input-plain"
              placeholder="Valor (R$)"
              value={form.valor}
              onChange={(e) => setForm({ ...form, valor: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Data</label>
            <input
              type="date"
              className="input-plain"
              value={form.data}
              onChange={(e) => setForm({ ...form, data: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">KM registrado</label>
            <input
              type="number"
              className="input-plain"
              placeholder="KM registrado"
              value={form.kmRegistrado}
              onChange={(e) => setForm({ ...form, kmRegistrado: e.target.value })}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Descrição</label>
            <input
              className="input-plain"
              placeholder="Descrição (ex.: Posto Shell)"
              value={form.descricao}
              onChange={(e) => setForm({ ...form, descricao: e.target.value })}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button type="submit" className="btn btn-primary" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Registrar gasto'}
          </button>
          <Link to="/gastos" className="btn btn-secondary">
            Cancelar
          </Link>
        </div>
      </form>
    </div>
  );
};
