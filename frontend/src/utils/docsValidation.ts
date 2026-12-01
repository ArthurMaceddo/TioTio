import {
  compareDateParts,
  DateParts,
  formatIsoDate,
  getTodayParts,
  parseIsoDate,
} from './dateValidation';
import { PLACA_REGEX } from './vehicleValidation';

export function extractLastPlateDigit(placa: string): number | null {
  const cleaned = placa.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (cleaned.length < 7 || !PLACA_REGEX.test(cleaned)) {
    return null;
  }
  const digits = cleaned.match(/\d/g);
  if (!digits || digits.length === 0) {
    return null;
  }
  return Number(digits[digits.length - 1]);
}

export function addMonthsClamped(isoDate: string, months: number): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return '';

  const totalMonths = parsed.year * 12 + (parsed.month - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDayInMonth = new Date(targetYear, targetMonth, 0).getDate();

  return formatIsoDate({
    year: targetYear,
    month: targetMonth,
    day: Math.min(parsed.day, maxDayInMonth),
  });
}

function daysBetweenParts(from: DateParts, to: DateParts): number {
  const fromUtc = Date.UTC(from.year, from.month - 1, from.day);
  const toUtc = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

function adjustWeekendToNextMonday(year: number, month: number, day: number): DateParts {
  const weekday = new Date(year, month - 1, day).getDay();
  const offset = weekday === 6 ? 2 : weekday === 0 ? 1 : 0;
  return { year, month, day: day + offset };
}

function getLastBusinessDayOfMonth(year: number, month: number): DateParts {
  const lastDay = new Date(year, month, 0).getDate();
  const weekday = new Date(year, month - 1, lastDay).getDay();
  const offset = weekday === 6 ? -1 : weekday === 0 ? -2 : 0;
  return { year, month, day: lastDay + offset };
}

/**
 * Calendário SEFAZ-SP (Cota Única s/ desconto ou 1ª parcela):
 * Finais 1..9 -> 11/01..19/01; Final 0 -> 20/01.
 * Se cair em fim de semana, avança para a próxima segunda-feira.
 */
export function calculateIpvaDueDateSP(
  lastDigit: number,
  situacaoIpva: string = 'Quitado',
  today: DateParts = getTodayParts(),
): string {
  const baseDay = lastDigit === 0 ? 20 : 10 + lastDigit;
  const currentYearDue = adjustWeekendToNextMonday(today.year, 1, baseDay);
  const diffDays = daysBetweenParts(today, currentYearDue);

  const isOverdueStatus = situacaoIpva.trim().toLowerCase() === 'atrasado';
  if (diffDays < -30 && !isOverdueStatus) {
    return formatIsoDate(adjustWeekendToNextMonday(today.year + 1, 1, baseDay));
  }

  return formatIsoDate(currentYearDue);
}

const LICENCIAMENTO_MES_SP: Record<number, number> = {
  1: 7,
  2: 7,
  3: 8,
  4: 8,
  5: 9,
  6: 9,
  7: 10,
  8: 10,
  9: 11,
  0: 12,
};

/**
 * Calendário DETRAN-SP (Transporte escolar / passageiros):
 * Finais 1-2: Julho; 3-4: Agosto; 5-6: Setembro; 7-8: Outubro; 9: Novembro; 0: Dezembro.
 * Último dia útil do mês (retrocede para sexta-feira se cair no fim de semana).
 */
export function calculateLicenciamentoDueDateSP(
  lastDigit: number,
  situacaoLicenciamento: string = 'Em dia',
  today: DateParts = getTodayParts(),
): string {
  const month = LICENCIAMENTO_MES_SP[lastDigit] ?? 12;
  const currentYearDue = getLastBusinessDayOfMonth(today.year, month);
  const diffDays = daysBetweenParts(today, currentYearDue);

  const isOverdueStatus = situacaoLicenciamento.trim().toLowerCase() === 'vencido';
  if (diffDays < -30 && !isOverdueStatus) {
    return formatIsoDate(getLastBusinessDayOfMonth(today.year + 1, month));
  }

  return formatIsoDate(currentYearDue);
}

export function calculateDatesFromPlate(
  placa: string,
  situacaoIpva: string,
  situacaoLicenciamento: string,
  today: DateParts = getTodayParts(),
): { dataVencimentoIpva: string; dataVencimentoLicenciamento: string } {
  const digit = extractLastPlateDigit(placa);
  if (digit === null) {
    return { dataVencimentoIpva: '', dataVencimentoLicenciamento: '' };
  }
  return {
    dataVencimentoIpva: calculateIpvaDueDateSP(digit, situacaoIpva, today),
    dataVencimentoLicenciamento: calculateLicenciamentoDueDateSP(digit, situacaoLicenciamento, today),
  };
}

export function formatCurrencyInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 10);
  if (!digits || Number(digits) === 0) return '';
  return (Number(digits) / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatCurrencyNumber(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '';
  }
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function parseCurrencyNumber(formatted: string): number | null {
  const digits = formatted.replace(/\D/g, '');
  if (!digits) return null;
  return Number(digits) / 100;
}

export const IPVA_ALIQUOTA_SP_ESCOLAR = 0.02;

export function calculateEstimatedIpvaFromFipe(valorFipeFormatted: string): string {
  const fipe = parseCurrencyNumber(valorFipeFormatted);
  if (fipe === null || fipe <= 0) return '';
  const ipva = Math.round(fipe * IPVA_ALIQUOTA_SP_ESCOLAR * 100) / 100;
  return formatCurrencyNumber(ipva);
}

export function calculateMonthlyDocsProvision(values: {
  ipvaIsento?: boolean;
  valorIpva: string;
  valorLicenciamento: string;
  valorVistoria: string;
}): number {
  const ipva = values.ipvaIsento ? 0 : (parseCurrencyNumber(values.valorIpva) ?? 0);
  const licenciamento = parseCurrencyNumber(values.valorLicenciamento) ?? 0;
  const vistoria = parseCurrencyNumber(values.valorVistoria) ?? 0;
  return (ipva + licenciamento + vistoria * 2) / 12;
}

export interface DocumentExpiryAlert {
  tone: 'ok' | 'warning' | 'overdue';
  text: string;
}

export function getDocumentExpiryAlert(
  isoDate: string,
  situacao?: string,
  settledValues: string[] = [],
  today: DateParts = getTodayParts(),
): DocumentExpiryAlert | null {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return null;

  const isSettled = situacao
    ? settledValues.some((v) => v.toLowerCase() === situacao.trim().toLowerCase())
    : false;

  const diffDays = compareDateParts(parsed, today) === 0 ? 0 : daysBetweenParts(today, parsed);

  if (diffDays < 0) {
    return isSettled
      ? { tone: 'ok', text: 'Em dia' }
      : { tone: 'overdue', text: 'Vencido' };
  }

  if (isSettled) {
    return { tone: 'ok', text: 'Em dia' };
  }

  if (diffDays === 0) {
    return { tone: 'warning', text: 'Vence hoje' };
  }

  if (diffDays <= 30) {
    return {
      tone: 'warning',
      text: diffDays === 1 ? 'Vence em 1 dia' : `Vence em ${diffDays} dias`,
    };
  }

  return { tone: 'ok', text: 'Em dia' };
}
