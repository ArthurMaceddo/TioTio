import React, { useEffect, useState } from 'react';
import {
  formatKmInput,
  formatKmNumber,
  getOilChangeStatus,
  OIL_CHANGE_INTERVAL_KM,
  parseKmNumber,
  validateUltimaTrocaVsAtual,
} from '../utils/maintenanceValidation';

export interface VehicleMaintenanceValues {
  kmAtual: string;
  dataUltimaTrocaOleo: string;
  kmUltimaTrocaOleo: string;
  kmProximaTrocaOleo: string;
}

interface VehicleMaintenanceFieldsProps {
  values: VehicleMaintenanceValues;
  onChange: (updates: Partial<VehicleMaintenanceValues>) => void;
  /** Alterar quando um registro diferente for carregado para edição/reset. */
  syncKey?: string | number;
}

function inferManualOverride(values: VehicleMaintenanceValues): boolean {
  const atual = parseKmNumber(values.kmAtual);
  const ultima = parseKmNumber(values.kmUltimaTrocaOleo);
  const proxima = parseKmNumber(values.kmProximaTrocaOleo);

  if (proxima === null) return false;
  const base = ultima !== null ? ultima : atual;
  if (base === null) return true;
  return proxima !== base + OIL_CHANGE_INTERVAL_KM;
}

export const VehicleMaintenanceFields: React.FC<VehicleMaintenanceFieldsProps> = ({
  values,
  onChange,
  syncKey,
}) => {
  const [manualOverride, setManualOverride] = useState<boolean>(() => inferManualOverride(values));

  useEffect(() => {
    setManualOverride(inferManualOverride(values));
    // Sincroniza flag apenas quando o formulário é reiniciado ou aberto em edição.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncKey]);

  const ultimaTrocaErro = validateUltimaTrocaVsAtual(values.kmAtual, values.kmUltimaTrocaOleo);
  const oilStatus = getOilChangeStatus(values.kmAtual, values.kmProximaTrocaOleo);

  function handleKmAtualChange(raw: string) {
    const formatted = formatKmInput(raw);
    const atualNum = parseKmNumber(formatted);
    const ultimaNum = parseKmNumber(values.kmUltimaTrocaOleo);

    if (ultimaNum === null && !manualOverride) {
      const suggested = atualNum !== null ? formatKmNumber(atualNum + OIL_CHANGE_INTERVAL_KM) : '';
      onChange({ kmAtual: formatted, kmProximaTrocaOleo: suggested });
      return;
    }

    onChange({ kmAtual: formatted });
  }

  function handleKmUltimaChange(raw: string) {
    const formatted = formatKmInput(raw);
    const ultimaNum = parseKmNumber(formatted);
    const atualNum = parseKmNumber(values.kmAtual);

    setManualOverride(false);

    if (ultimaNum !== null) {
      onChange({
        kmUltimaTrocaOleo: formatted,
        kmProximaTrocaOleo: formatKmNumber(ultimaNum + OIL_CHANGE_INTERVAL_KM),
      });
      return;
    }

    const fallback = atualNum !== null ? formatKmNumber(atualNum + OIL_CHANGE_INTERVAL_KM) : '';
    onChange({
      kmUltimaTrocaOleo: formatted,
      kmProximaTrocaOleo: fallback,
    });
  }

  function handleKmProximaChange(raw: string) {
    const formatted = formatKmInput(raw);
    setManualOverride(true);
    onChange({ kmProximaTrocaOleo: formatted });
  }

  return (
    <div className="grid-2">
      <div className="form-group">
        <label className="form-label">Quilometragem atual</label>
        <input
          type="text"
          inputMode="numeric"
          className="input-plain"
          placeholder="Ex.: 85.000"
          value={values.kmAtual}
          onChange={(e) => handleKmAtualChange(e.target.value)}
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label">Data da última troca de óleo</label>
        <input
          type="date"
          className="input-plain"
          value={values.dataUltimaTrocaOleo}
          onChange={(e) => onChange({ dataUltimaTrocaOleo: e.target.value })}
        />
      </div>

      <div className="form-group">
        <label className="form-label">Quilometragem da última troca de óleo</label>
        <input
          type="text"
          inputMode="numeric"
          className="input-plain"
          placeholder="Ex.: 80.000"
          value={values.kmUltimaTrocaOleo}
          onChange={(e) => handleKmUltimaChange(e.target.value)}
        />
        {ultimaTrocaErro && (
          <span style={{ fontSize: 12, color: 'var(--red-text)', fontWeight: 500 }}>
            {ultimaTrocaErro}
          </span>
        )}
      </div>

      <div className="form-group">
        <label className="form-label">Quilometragem prevista para próxima troca</label>
        <input
          type="text"
          inputMode="numeric"
          className="input-plain"
          placeholder="Ex.: 90.000"
          value={values.kmProximaTrocaOleo}
          onChange={(e) => handleKmProximaChange(e.target.value)}
          required
        />
        {oilStatus && (
          <span
            style={{
              fontSize: 12,
              fontWeight: oilStatus.tone === 'normal' ? 500 : 600,
              color:
                oilStatus.tone === 'overdue'
                  ? 'var(--red-text)'
                  : oilStatus.tone === 'warning'
                    ? 'var(--amber-text)'
                    : 'var(--text-muted)',
            }}
          >
            {oilStatus.text}
          </span>
        )}
      </div>
    </div>
  );
};
