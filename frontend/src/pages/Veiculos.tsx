import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Van } from '../types';
import { IconVan } from '../components/Icons';

export const Veiculos: React.FC = () => {
  const [vans, setVans] = useState<Van[]>([]);
  const [kmInputs, setKmInputs] = useState<Record<number, string>>({});
  const [erro, setErro] = useState('');

  async function carregar() {
    const lista = await apiFetch<Van[]>('/vans');
    setVans(lista);
  }

  useEffect(() => {
    carregar();
  }, []);

  async function atualizarKm(vanId: number) {
    setErro('');
    try {
      await apiFetch(`/vans/${vanId}/km`, {
        method: 'PATCH',
        body: JSON.stringify({ kmAtual: Number(kmInputs[vanId]) }),
      });
      setKmInputs((prev) => ({ ...prev, [vanId]: '' }));
      carregar();
    } catch (err: any) {
      setErro(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Veículos</h1>
          <p className="page-subtitle">Gerencie vans, quilometragem mensal, manutenção e documentos.</p>
        </div>
        <Link to="/veiculos/novo" className="btn btn-primary">
          + Novo veículo
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      {vans.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">
              <IconVan size={24} />
            </div>
            <div className="empty-state-title">Nenhum veículo cadastrado</div>
            <div className="empty-state-desc">
              Adicione sua van escolar para acompanhar quilometragem, troca de óleo, IPVA e licenciamento.
            </div>
            <Link to="/veiculos/novo" className="btn btn-primary">
              + Novo veículo
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {vans.map((v) => (
            <div key={v.id} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 style={{ fontSize: 18 }}>{v.marca} {v.modelo} ({v.ano})</h2>
                  <span className="badge badge-blue" style={{ marginTop: 4 }}>{v.placa} • {v.quantidadeLugares} lugares</span>
                </div>

                <div className="vehicle-card-actions">
                  <input
                    type="number"
                    className="input-plain vehicle-km-input"
                    placeholder={`Atual: ${v.kmAtual} km`}
                    value={kmInputs[v.id] || ''}
                    onChange={(e) => setKmInputs({ ...kmInputs, [v.id]: e.target.value })}
                  />
                  <button className="btn btn-primary btn-sm" onClick={() => atualizarKm(v.id)}>
                    Atualizar KM
                  </button>
                  <Link to={`/veiculos/${v.id}/editar`} className="btn btn-secondary btn-sm">
                    Editar
                  </Link>
                </div>
              </div>

              <div className="grid-4 tabular-nums" style={{ fontSize: 13 }}>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>KM Atual</div>
                  <strong>{v.kmAtual.toLocaleString('pt-BR')} km</strong>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Próxima troca de óleo</div>
                  <strong>{v.kmProximaTrocaOleo.toLocaleString('pt-BR')} km</strong>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>IPVA ({v.ipvaIsento ? 'Isento' : v.situacaoIpva})</div>
                  <strong>
                    {v.ipvaIsento || !v.dataVencimentoIpva
                      ? 'Isento'
                      : new Date(v.dataVencimentoIpva).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}
                  </strong>
                </div>
                <div>
                  <div style={{ color: 'var(--text-muted)' }}>Licenciamento ({v.situacaoLicenciamento})</div>
                  <strong>{new Date(v.dataVencimentoLicenciamento).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</strong>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
