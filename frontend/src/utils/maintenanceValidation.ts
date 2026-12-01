export const OIL_CHANGE_INTERVAL_KM = 10000;
const MAX_KM_DIGITS = 8;

export function formatKmNumber(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '';
  }
  return Math.max(0, Math.trunc(value)).toLocaleString('pt-BR');
}

export function formatKmInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, MAX_KM_DIGITS);
  if (!digits) return '';
  return Number(digits).toLocaleString('pt-BR');
}

export function parseKmNumber(formatted: string): number | null {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return null;
  return Number(digits);
}

export interface OilChangeStatus {
  tone: 'normal' | 'warning' | 'overdue';
  text: string;
}

export function getOilChangeStatus(kmAtualRaw: string, kmProximaRaw: string): OilChangeStatus | null {
  const atual = parseKmNumber(kmAtualRaw);
  const proxima = parseKmNumber(kmProximaRaw);
  if (atual === null || proxima === null) {
    return null;
  }

  const diff = proxima - atual;
  if (diff > 0) {
    return {
      tone: 'normal',
      text: `Faltam ${formatKmNumber(diff)} km para a próxima troca`,
    };
  }
  if (diff === 0) {
    return {
      tone: 'warning',
      text: 'Troca de óleo prevista para a quilometragem atual',
    };
  }
  return {
    tone: 'overdue',
    text: `Troca de óleo vencida há ${formatKmNumber(Math.abs(diff))} km`,
  };
}

export function validateUltimaTrocaVsAtual(kmAtualRaw: string, kmUltimaRaw: string): string | null {
  const atual = parseKmNumber(kmAtualRaw);
  const ultima = parseKmNumber(kmUltimaRaw);
  if (atual !== null && ultima !== null && ultima > atual) {
    return 'A quilometragem da última troca de óleo não pode ser maior que a quilometragem atual.';
  }
  return null;
}

export function validateMaintenanceKm(values: {
  kmAtual: string;
  kmUltimaTrocaOleo: string;
  kmProximaTrocaOleo: string;
}): string | null {
  const atual = parseKmNumber(values.kmAtual);
  if (atual === null) {
    return 'Informe a quilometragem atual do veículo.';
  }

  const ultimaErro = validateUltimaTrocaVsAtual(values.kmAtual, values.kmUltimaTrocaOleo);
  if (ultimaErro) {
    return ultimaErro;
  }

  const proxima = parseKmNumber(values.kmProximaTrocaOleo);
  if (proxima === null || proxima < 1) {
    return 'Informe a quilometragem prevista para a próxima troca de óleo.';
  }

  return null;
}
