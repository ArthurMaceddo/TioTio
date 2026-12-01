import React, { useEffect, useState } from 'react';
import { formatCurrencyInput } from '../utils/docsValidation';
import {
  getModelosDisponiveis,
  MARCAS_VEICULO,
  OPCAO_OUTRO,
  resolveMarcaModeloSelection,
  sanitizePlacaInput,
} from '../utils/vehicleValidation';

interface VehicleIdentificationValues {
  placa: string;
  marca: string;
  modelo: string;
  valorFipe: string;
  ano: string;
  quantidadeLugares: string;
}

interface VehicleIdentificationFieldsProps {
  values: VehicleIdentificationValues;
  onChange: (updates: Partial<VehicleIdentificationValues>) => void;
  /** Alterar quando um novo registro for carregado para edição, sincronizando os selects. */
  syncKey?: string | number;
}

export const VehicleIdentificationFields: React.FC<VehicleIdentificationFieldsProps> = ({
  values,
  onChange,
  syncKey,
}) => {
  const initialSelection = resolveMarcaModeloSelection(values.marca, values.modelo);
  const [marcaSelect, setMarcaSelect] = useState<string>(initialSelection.marcaSelect);
  const [modeloSelect, setModeloSelect] = useState<string>(initialSelection.modeloSelect);

  useEffect(() => {
    const resolved = resolveMarcaModeloSelection(values.marca, values.modelo);
    setMarcaSelect(resolved.marcaSelect);
    setModeloSelect(resolved.modeloSelect);
    // Sincroniza selects apenas quando um registro diferente é aberto para edição/reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncKey]);

  const modelosDisponiveis = getModelosDisponiveis(marcaSelect);

  function handleMarcaSelectChange(novaMarca: string) {
    setMarcaSelect(novaMarca);
    setModeloSelect('');

    if (!novaMarca || novaMarca === OPCAO_OUTRO) {
      onChange({ marca: '', modelo: '' });
      return;
    }

    onChange({ marca: novaMarca, modelo: '' });
  }

  function handleModeloSelectChange(novoModelo: string) {
    setModeloSelect(novoModelo);

    if (!novoModelo || novoModelo === OPCAO_OUTRO) {
      onChange({ modelo: '' });
      return;
    }

    onChange({ modelo: novoModelo });
  }

  return (
    <>
      <div className="grid-2" style={{ marginBottom: 12 }}>
        <div className="form-group">
          <label className="form-label">Placa</label>
          <input
            className="input-plain"
            placeholder="Ex.: ABC1D23"
            maxLength={7}
            value={values.placa}
            onChange={(e) => onChange({ placa: sanitizePlacaInput(e.target.value) })}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label">Marca</label>
          <select
            className="input-plain"
            value={marcaSelect}
            onChange={(e) => handleMarcaSelectChange(e.target.value)}
            required
          >
            <option value="">Selecione a marca</option>
            {MARCAS_VEICULO.map((marca) => (
              <option key={marca} value={marca}>
                {marca}
              </option>
            ))}
            <option value={OPCAO_OUTRO}>{OPCAO_OUTRO}</option>
          </select>

          {marcaSelect === OPCAO_OUTRO && (
            <input
              className="input-plain"
              style={{ marginTop: 8 }}
              placeholder="Digite a marca do veículo"
              value={values.marca}
              onChange={(e) => onChange({ marca: e.target.value })}
              required
            />
          )}
        </div>
      </div>

      <div className="form-group" style={{ marginBottom: 12 }}>
        <label className="form-label">Modelo</label>
        <select
          className="input-plain"
          value={modeloSelect}
          onChange={(e) => handleModeloSelectChange(e.target.value)}
          disabled={!marcaSelect}
          required
        >
          {!marcaSelect ? (
            <option value="">Selecione uma marca primeiro</option>
          ) : (
            <>
              <option value="">Selecione o modelo</option>
              {modelosDisponiveis.map((modelo) => (
                <option key={modelo} value={modelo}>
                  {modelo}
                </option>
              ))}
            </>
          )}
        </select>

        {marcaSelect && modeloSelect === OPCAO_OUTRO && (
          <input
            className="input-plain"
            style={{ marginTop: 8 }}
            placeholder="Digite o modelo do veículo"
            value={values.modelo}
            onChange={(e) => onChange({ modelo: e.target.value })}
            required
          />
        )}
      </div>

      <div className="form-group" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <label className="form-label">Valor FIPE / Venal (R$)</label>
          <a
            href="https://veiculos.fipe.org.br/"
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontSize: 12, fontWeight: 500, color: 'var(--royal-blue)' }}
          >
            Consultar tabela FIPE ↗
          </a>
        </div>
        <input
          type="text"
          inputMode="numeric"
          className="input-plain"
          placeholder="Ex.: 145.000,00"
          value={values.valorFipe}
          onChange={(e) => onChange({ valorFipe: formatCurrencyInput(e.target.value) })}
        />
      </div>

      <div className="grid-2">
        <div className="form-group">
          <label className="form-label">Ano</label>
          <input
            type="number"
            className="input-plain"
            value={values.ano}
            onChange={(e) => onChange({ ano: e.target.value })}
            required
          />
        </div>
        <div className="form-group">
          <label className="form-label">Quantidade de lugares</label>
          <input
            type="number"
            className="input-plain"
            value={values.quantidadeLugares}
            onChange={(e) => onChange({ quantidadeLugares: e.target.value })}
            required
          />
        </div>
      </div>
    </>
  );
};
