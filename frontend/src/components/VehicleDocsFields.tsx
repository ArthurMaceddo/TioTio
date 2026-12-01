import React from 'react';
import {
  addMonthsClamped,
  calculateDatesFromPlate,
  calculateEstimatedIpvaFromFipe,
  calculateMonthlyDocsProvision,
  DocumentExpiryAlert,
  formatCurrencyInput,
  formatCurrencyNumber,
  getDocumentExpiryAlert,
} from '../utils/docsValidation';

export interface VehicleDocsValues {
  placa: string;
  valorFipe: string;
  dataUltimaVistoria: string;
  dataProximaVistoria: string;
  valorVistoria: string;
  ipvaIsento: boolean;
  dataVencimentoIpva: string;
  valorIpva: string;
  situacaoIpva: string;
  dataVencimentoLicenciamento: string;
  valorLicenciamento: string;
  situacaoLicenciamento: string;
}

interface VehicleDocsFieldsProps {
  values: VehicleDocsValues;
  onChange: (updates: Partial<VehicleDocsValues>) => void;
}

function ExpiryBadge({ alert }: { alert: DocumentExpiryAlert | null }) {
  if (!alert) return null;

  const badgeClass =
    alert.tone === 'overdue'
      ? 'badge badge-red'
      : alert.tone === 'warning'
        ? 'badge badge-amber'
        : 'badge badge-green';

  return (
    <span className={badgeClass} style={{ fontSize: 11, padding: '2px 8px', alignSelf: 'flex-start' }}>
      {alert.text}
    </span>
  );
}

export const VehicleDocsFields: React.FC<VehicleDocsFieldsProps> = ({ values, onChange }) => {
  const vistoriaAlert = getDocumentExpiryAlert(values.dataProximaVistoria);
  const ipvaAlert = getDocumentExpiryAlert(values.dataVencimentoIpva, values.situacaoIpva, ['Quitado']);
  const licenciamentoAlert = getDocumentExpiryAlert(
    values.dataVencimentoLicenciamento,
    values.situacaoLicenciamento,
    ['Em dia'],
  );
  const provisaoMensal = calculateMonthlyDocsProvision(values);

  function handleUltimaVistoriaChange(novaData: string) {
    if (!novaData) {
      onChange({ dataUltimaVistoria: '', dataProximaVistoria: '' });
      return;
    }
    const proxima = addMonthsClamped(novaData, 6);
    onChange({
      dataUltimaVistoria: novaData,
      dataProximaVistoria: proxima || values.dataProximaVistoria,
    });
  }

  function handleSituacaoIpvaChange(novaSituacao: string) {
    const calculated = calculateDatesFromPlate(
      values.placa,
      novaSituacao,
      values.situacaoLicenciamento,
    );
    if (calculated.dataVencimentoIpva) {
      onChange({
        situacaoIpva: novaSituacao,
        dataVencimentoIpva: calculated.dataVencimentoIpva,
      });
      return;
    }
    onChange({ situacaoIpva: novaSituacao });
  }

  function handleIpvaIsentoChange(isento: boolean) {
    if (isento) {
      onChange({
        ipvaIsento: true,
        valorIpva: '0,00',
        dataVencimentoIpva: '',
        situacaoIpva: 'Isento',
      });
      return;
    }

    const situacaoPadrao = 'Quitado';
    const calculatedDates = calculateDatesFromPlate(
      values.placa,
      situacaoPadrao,
      values.situacaoLicenciamento,
    );

    onChange({
      ipvaIsento: false,
      situacaoIpva: situacaoPadrao,
      dataVencimentoIpva: calculatedDates.dataVencimentoIpva,
      valorIpva: calculateEstimatedIpvaFromFipe(values.valorFipe),
    });
  }

  function handleSituacaoLicenciamentoChange(novaSituacao: string) {
    const calculated = calculateDatesFromPlate(
      values.placa,
      values.situacaoIpva,
      novaSituacao,
    );
    if (calculated.dataVencimentoLicenciamento) {
      onChange({
        situacaoLicenciamento: novaSituacao,
        dataVencimentoLicenciamento: calculated.dataVencimentoLicenciamento,
      });
      return;
    }
    onChange({ situacaoLicenciamento: novaSituacao });
  }

  return (
    <>
      <div className="grid-3" style={{ marginBottom: 12 }}>
        <div className="form-group">
          <label className="form-label">Data da última vistoria</label>
          <input
            type="date"
            className="input-plain"
            value={values.dataUltimaVistoria}
            onChange={(e) => handleUltimaVistoriaChange(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Data da próxima vistoria</label>
          <input
            type="date"
            className="input-plain"
            value={values.dataProximaVistoria}
            onChange={(e) => onChange({ dataProximaVistoria: e.target.value })}
          />
          <ExpiryBadge alert={vistoriaAlert} />
        </div>

        <div className="form-group">
          <label className="form-label">Valor da vistoria (R$)</label>
          <input
            type="text"
            inputMode="numeric"
            className="input-plain"
            placeholder="0,00"
            value={values.valorVistoria}
            onChange={(e) => onChange({ valorVistoria: formatCurrencyInput(e.target.value) })}
          />
        </div>
      </div>

      <label
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          fontSize: 13,
          fontWeight: 600,
          color: 'var(--prussian-blue)',
          cursor: 'pointer',
          marginBottom: 12,
        }}
      >
        <input
          type="checkbox"
          checked={values.ipvaIsento}
          onChange={(e) => handleIpvaIsentoChange(e.target.checked)}
        />
        Isento de IPVA (Transporte Escolar autorizado - SP)
      </label>

      <div className="grid-2">
        <div className="form-group">
          <label className="form-label">Vencimento do IPVA</label>
          {values.ipvaIsento ? (
            <input
              type="text"
              className="input-plain"
              value=""
              placeholder="Não se aplica"
              disabled
            />
          ) : (
            <input
              type="date"
              className="input-plain input-calculated"
              value={values.dataVencimentoIpva}
              disabled
            />
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {values.ipvaIsento
                ? 'Veículo isento de IPVA'
                : 'Calculado automaticamente pelo final da placa (SP)'}
            </span>
            {!values.ipvaIsento && <ExpiryBadge alert={ipvaAlert} />}
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Situação do IPVA</label>
          <select
            className="input-plain"
            value={values.ipvaIsento ? 'Isento' : values.situacaoIpva}
            onChange={(e) => handleSituacaoIpvaChange(e.target.value)}
            disabled={values.ipvaIsento}
          >
            <option value="Quitado">Quitado</option>
            <option value="Pendente">Pendente</option>
            <option value="Atrasado">Atrasado</option>
            <option value="Isento">Isento</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Vencimento do licenciamento</label>
          <input
            type="date"
            className="input-plain input-calculated"
            value={values.dataVencimentoLicenciamento}
            disabled
          />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Calculado automaticamente pelo final da placa (SP)
            </span>
            <ExpiryBadge alert={licenciamentoAlert} />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Situação do licenciamento</label>
          <select
            className="input-plain"
            value={values.situacaoLicenciamento}
            onChange={(e) => handleSituacaoLicenciamentoChange(e.target.value)}
          >
            <option value="Em dia">Em dia</option>
            <option value="Pendente">Pendente</option>
            <option value="Vencido">Vencido</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">Valor estimado do IPVA (R$)</label>
          <input
            type="text"
            inputMode="numeric"
            className="input-plain"
            placeholder="Ex.: 2.900,00"
            value={values.valorIpva}
            onChange={(e) => onChange({ valorIpva: formatCurrencyInput(e.target.value) })}
            disabled={values.ipvaIsento}
          />
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {values.ipvaIsento
              ? 'Isenção aplicada (R$ 0,00)'
              : 'Alíquota padrão de 2% sobre o Valor FIPE (SP)'}
          </span>
        </div>

        <div className="form-group">
          <label className="form-label">Valor do licenciamento (R$)</label>
          <input
            type="text"
            inputMode="numeric"
            className="input-plain"
            placeholder="Ex.: 167,70"
            value={values.valorLicenciamento}
            onChange={(e) => onChange({ valorLicenciamento: formatCurrencyInput(e.target.value) })}
          />
        </div>
      </div>

      <div className="alert-info" style={{ marginTop: 14 }}>
        <span>
          <strong>Provisão mensal recomendada para documentação:</strong> R$ {formatCurrencyNumber(provisaoMensal)}/mês{' '}
          <span style={{ opacity: 0.85 }}>
            (considerando IPVA, licenciamento anual e 2 vistorias semestrais)
          </span>
        </span>
      </div>
    </>
  );
};
