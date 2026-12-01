export const MARCAS_VEICULO = [
  'Mercedes-Benz',
  'Renault',
  'Fiat',
  'Ford',
  'Iveco',
  'Peugeot',
  'Citroën',
  'Volkswagen',
] as const;

export const MODELOS_POR_MARCA: Record<string, readonly string[]> = {
  'Mercedes-Benz': ['Sprinter'],
  Renault: ['Master'],
  Fiat: ['Ducato', 'Scudo'],
  Ford: ['Transit'],
  Iveco: ['Daily'],
  Peugeot: ['Boxer', 'Expert'],
  Citroën: ['Jumper', 'Jumpy'],
  Volkswagen: ['Kombi', 'Crafter'],
};

export const OPCAO_OUTRO = 'Outro';

export const PLACA_REGEX = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

/**
 * Sanitiza progressivamente a placa digitada para aceitar apenas:
 * - Posições 0..2: letras (A-Z)
 * - Posição 3: número (0-9)
 * - Posição 4: letra (Mercosul LLLNLNN) ou número (cinza LLLNNNN)
 * - Posições 5..6: números (0-9)
 * Máximo de 7 caracteres.
 */
export function sanitizePlacaInput(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let result = '';

  for (const ch of cleaned) {
    const pos = result.length;
    if (pos >= 7) break;

    if (pos < 3) {
      if (/[A-Z]/.test(ch)) result += ch;
    } else if (pos === 3) {
      if (/[0-9]/.test(ch)) result += ch;
    } else if (pos === 4) {
      if (/[A-Z0-9]/.test(ch)) result += ch;
    } else {
      if (/[0-9]/.test(ch)) result += ch;
    }
  }

  return result;
}

export function validatePlaca(placa: string): string | null {
  const normalized = placa.toUpperCase().trim();
  if (!PLACA_REGEX.test(normalized)) {
    return 'Placa inválida. Informe 7 caracteres no padrão Mercosul (ABC1D23) ou cinza (ABC1234).';
  }
  return null;
}

export function getModelosDisponiveis(marcaSelect: string): string[] {
  if (!marcaSelect) return [];
  const modelos = MODELOS_POR_MARCA[marcaSelect] ?? [];
  return [...modelos, OPCAO_OUTRO];
}

export interface MarcaModeloSelection {
  marcaSelect: string;
  modeloSelect: string;
}

export function resolveMarcaModeloSelection(marca: string, modelo: string): MarcaModeloSelection {
  const trimmedMarca = marca.trim();
  const trimmedModelo = modelo.trim();

  if (!trimmedMarca) {
    return { marcaSelect: '', modeloSelect: '' };
  }

  const matchedMarca = MARCAS_VEICULO.find(
    (item) => item.toLowerCase() === trimmedMarca.toLowerCase(),
  );

  if (!matchedMarca) {
    return {
      marcaSelect: OPCAO_OUTRO,
      modeloSelect: trimmedModelo ? OPCAO_OUTRO : '',
    };
  }

  if (!trimmedModelo) {
    return { marcaSelect: matchedMarca, modeloSelect: '' };
  }

  const modelos = MODELOS_POR_MARCA[matchedMarca] ?? [];
  const matchedModelo = modelos.find(
    (item) => item.toLowerCase() === trimmedModelo.toLowerCase(),
  );

  return {
    marcaSelect: matchedMarca,
    modeloSelect: matchedModelo ?? OPCAO_OUTRO,
  };
}
