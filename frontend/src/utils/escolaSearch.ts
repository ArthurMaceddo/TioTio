import { EscolaBase, ESCOLAS_INDAIATUBA } from '../data/escolasIndaiatuba';

/** Remove diacritics and lowercase for accent-insensitive comparison */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Filter schools by query (matches name or bairro, accent-insensitive) */
export function searchEscolas(query: string): EscolaBase[] {
  if (!query || query.trim().length < 2) return [];
  const q = normalizeText(query);
  return ESCOLAS_INDAIATUBA.filter(
    (e) =>
      normalizeText(e.nome).includes(q) ||
      normalizeText(e.bairro).includes(q)
  ).slice(0, 8);
}

/** Apply CEP mask: 00000-000 (digits only, max 8) */
export function formatCep(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length > 5) {
    return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  }
  return digits;
}

export interface CepResult {
  logradouro: string;
  bairro: string;
  cidade: string;
  uf: string;
}

/**
 * Fetch address from ViaCEP.
 * Returns null on any error or when the API returns { erro: true }.
 */
export async function buscarCep(cep: string): Promise<CepResult | null> {
  const digits = cep.replace(/\D/g, '');
  if (digits.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.erro) return null;
    return {
      logradouro: data.logradouro ?? '',
      bairro: data.bairro ?? '',
      cidade: data.localidade ?? '',
      uf: data.uf ?? '',
    };
  } catch {
    return null;
  }
}
