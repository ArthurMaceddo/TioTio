import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { GastoVan } from '../types';
import { IconWallet } from '../components/Icons';

export const Gastos: React.FC = () => {
  const [gastos, setGastos] = useState<GastoVan[]>([]);

  async function carregar() {
    setGastos(await apiFetch<GastoVan[]>('/gastos'));
  }

  useEffect(() => {
    carregar();
  }, []);

  async function excluir(id: number) {
    await apiFetch(`/gastos/${id}`, { method: 'DELETE' });
    carregar();
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Gastos do Veículo</h1>
          <p className="page-subtitle">Registre abastecimentos e manutenções.</p>
        </div>
        <Link to="/gastos/novo" className="btn btn-primary">
          + Novo gasto
        </Link>
      </div>

      <div className="card table-container">
        {gastos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <IconWallet size={24} />
            </div>
            <div className="empty-state-title">Nenhum gasto registrado</div>
            <div className="empty-state-desc">
              Lance abastecimentos e manutenções da van para acompanhar custos mensais no painel financeiro.
            </div>
            <Link to="/gastos/novo" className="btn btn-primary">
              + Novo gasto
            </Link>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Veículo</th>
                <th>Tipo</th>
                <th>Descrição</th>
                <th>KM</th>
                <th>Valor</th>
                <th style={{ textAlign: 'right' }}>Ações</th>
              </tr>
            </thead>
            <tbody>
              {gastos.map((g) => (
                <tr key={g.id}>
                  <td>{new Date(g.data).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}</td>
                  <td>{g.van.modelo} ({g.van.placa})</td>
                  <td>
                    <span className={`badge ${g.tipo === 'combustivel' ? 'badge-blue' : 'badge-amber'}`}>
                      {g.tipo === 'combustivel' ? 'Combustível' : 'Manutenção'}
                    </span>
                  </td>
                  <td>{g.descricao || '—'}</td>
                  <td>{g.kmRegistrado.toLocaleString('pt-BR')} km</td>
                  <td><strong>{g.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-danger btn-sm" onClick={() => excluir(g.id)}>Excluir</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
