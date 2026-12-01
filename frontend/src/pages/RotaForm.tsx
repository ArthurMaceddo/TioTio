import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Van } from '../types';

export const RotaForm: React.FC = () => {
  const navigate = useNavigate();
  const [vans, setVans] = useState<Van[]>([]);
  const [nomeManual, setNomeManual] = useState(false);
  const [formRota, setFormRota] = useState({
    vanId: '',
    nome: 'Manhã – Ida',
    turno: 'Manhã',
    sentido: 'Ida',
    kmEstimado: '',
  });
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    apiFetch<Van[]>('/vans')
      .then((v) => {
        setVans(v);
        if (v.length > 0) {
          setFormRota((prev) => ({ ...prev, vanId: prev.vanId || String(v[0].id) }));
        }
      })
      .catch((err: any) => setErro(err?.message || 'Erro ao carregar veículos.'));
  }, []);

  function handleTurnoChange(turno: string) {
    setFormRota((prev) => ({
      ...prev,
      turno,
      nome: nomeManual ? prev.nome : `${turno} – ${prev.sentido}`,
    }));
  }

  function handleSentidoChange(sentido: string) {
    setFormRota((prev) => ({
      ...prev,
      sentido,
      nome: nomeManual ? prev.nome : `${prev.turno} – ${sentido}`,
    }));
  }

  async function handleCriarRota(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    try {
      setSalvando(true);
      await apiFetch('/rotas', { method: 'POST', body: JSON.stringify(formRota) });
      navigate('/rotas');
    } catch (err: any) {
      setErro(err?.message || 'Erro ao criar rota.');
      setSalvando(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Nova Rota</h1>
          <p className="page-subtitle">Cadastre um novo trajeto e vincule o veículo utilizado.</p>
        </div>
        <Link to="/rotas" className="btn btn-secondary">
          Voltar para rotas
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      <form className="card" onSubmit={handleCriarRota}>
        <h3 style={{ fontSize: 16, marginBottom: 14 }}>Dados da rota</h3>

        <div className="grid-3" style={{ marginBottom: 12 }}>
          <div className="form-group">
            <label className="form-label">Nome da rota</label>
            <input
              className="input-plain"
              placeholder="Ex.: Manhã – Ida"
              value={formRota.nome}
              onChange={(e) => {
                setNomeManual(true);
                setFormRota({ ...formRota, nome: e.target.value });
              }}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Turno</label>
            <select
              className="input-plain"
              value={formRota.turno}
              onChange={(e) => handleTurnoChange(e.target.value)}
            >
              <option value="Manhã">Manhã</option>
              <option value="Tarde">Tarde</option>
              <option value="Noite">Noite</option>
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Sentido</label>
            <select
              className="input-plain"
              value={formRota.sentido}
              onChange={(e) => handleSentidoChange(e.target.value)}
            >
              <option value="Ida">Ida — Casa → Escola</option>
              <option value="Volta">Volta — Escola → Casa</option>
            </select>
          </div>
        </div>

        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div className="form-group">
            <label className="form-label">Veículo utilizado</label>
            <select
              className="input-plain"
              value={formRota.vanId}
              onChange={(e) => setFormRota({ ...formRota, vanId: e.target.value })}
              required
            >
              <option value="">Selecione o veículo</option>
              {vans.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.modelo} ({v.placa} • {v.quantidadeLugares} lugares)
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Quilometragem estimada (km)</label>
            <input
              type="number"
              step="0.1"
              className="input-plain"
              placeholder="Ex.: 18.5"
              value={formRota.kmEstimado}
              onChange={(e) => setFormRota({ ...formRota, kmEstimado: e.target.value })}
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button type="submit" className="btn btn-primary" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Criar rota'}
          </button>
          <Link to="/rotas" className="btn btn-secondary">
            Cancelar
          </Link>
        </div>
      </form>
    </div>
  );
};
