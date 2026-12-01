import React, { useEffect, useRef, useState } from 'react';
import { buscarCep, formatCep } from '../utils/escolaSearch';

export interface StructuredAddress {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export const EMPTY_ADDRESS: StructuredAddress = {
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: 'SP',
};

export function formatStructuredAddress(addr: StructuredAddress): string {
  const parts: string[] = [];
  const mainLine = [addr.logradouro.trim(), addr.numero.trim()].filter(Boolean).join(', ');
  if (mainLine) parts.push(mainLine);
  if (addr.complemento.trim()) parts.push(addr.complemento.trim());
  const local = [addr.bairro.trim(), [addr.cidade.trim(), addr.uf.trim().toUpperCase()].filter(Boolean).join('/')]
    .filter(Boolean)
    .join(', ');
  if (local) parts.push(local);
  if (addr.cep.trim()) parts.push(`CEP ${addr.cep.trim()}`);
  return parts.join(' — ');
}

export function isStructuredAddressComplete(addr: StructuredAddress): boolean {
  return Boolean(
    addr.cep.replace(/\D/g, '').length === 8 &&
      addr.logradouro.trim() &&
      addr.numero.trim() &&
      addr.bairro.trim() &&
      addr.cidade.trim() &&
      addr.uf.trim().length === 2,
  );
}

export function parseStructuredAddress(raw?: string | null): StructuredAddress {
  if (!raw || !raw.trim()) return { ...EMPTY_ADDRESS };

  let text = raw.trim();
  let cep = '';
  const cepMatch = /(?:CEP\s*)?(\d{5}-?\d{3})/i.exec(text);
  if (cepMatch) {
    cep = formatCep(cepMatch[1]);
    text = text.replace(cepMatch[0], '').replace(/\s*—\s*$/, '').trim();
  }

  const segments = text
    .split(' — ')
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length >= 2) {
    const first = segments[0];
    const last = segments[segments.length - 1];
    const complemento = segments.length >= 3 ? segments.slice(1, -1).join(' — ') : '';

    let logradouro = first;
    let numero = '';
    const streetMatch = /^(.*),\s*([^,]+)$/.exec(first);
    if (streetMatch) {
      logradouro = streetMatch[1].trim();
      numero = streetMatch[2].trim();
    }

    let bairro = '';
    let cidade = '';
    let uf = 'SP';
    const localParts = last.split(',').map((s) => s.trim()).filter(Boolean);
    if (localParts.length >= 2) {
      bairro = localParts[0];
      const cityState = localParts.slice(1).join(', ');
      const ufMatch = /^(.*)\/([A-Za-z]{2})$/.exec(cityState);
      if (ufMatch) {
        cidade = ufMatch[1].trim();
        uf = ufMatch[2].toUpperCase();
      } else {
        cidade = cityState;
      }
    } else if (localParts.length === 1) {
      const ufMatch = /^(.*)\/([A-Za-z]{2})$/.exec(localParts[0]);
      if (ufMatch) {
        cidade = ufMatch[1].trim();
        uf = ufMatch[2].toUpperCase();
      } else {
        bairro = localParts[0];
      }
    }

    return { cep, logradouro, numero, complemento, bairro, cidade, uf };
  }

  const legacyMatch = /^(.*),\s*(\d+[\w/-]*)$/.exec(text);
  if (legacyMatch) {
    return {
      ...EMPTY_ADDRESS,
      cep,
      logradouro: legacyMatch[1].trim(),
      numero: legacyMatch[2].trim(),
    };
  }

  return {
    ...EMPTY_ADDRESS,
    cep,
    logradouro: text,
  };
}

interface StructuredAddressFieldsProps {
  value: StructuredAddress;
  onChange: (next: StructuredAddress) => void;
  disabled?: boolean;
  required?: boolean;
}

export const StructuredAddressFields: React.FC<StructuredAddressFieldsProps> = ({
  value,
  onChange,
  disabled = false,
  required = true,
}) => {
  const [cepLoading, setCepLoading] = useState(false);
  const cepTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestValue = useRef(value);
  latestValue.current = value;

  useEffect(() => {
    return () => {
      if (cepTimeout.current) clearTimeout(cepTimeout.current);
    };
  }, []);

  function handleCepChange(raw: string) {
    const masked = formatCep(raw);
    const updated = { ...latestValue.current, cep: masked };
    onChange(updated);

    const digits = masked.replace(/\D/g, '');
    if (digits.length === 8) {
      if (cepTimeout.current) clearTimeout(cepTimeout.current);
      cepTimeout.current = setTimeout(async () => {
        setCepLoading(true);
        const result = await buscarCep(digits);
        setCepLoading(false);
        if (result) {
          onChange({
            ...latestValue.current,
            cep: masked,
            logradouro: result.logradouro || latestValue.current.logradouro,
            bairro: result.bairro || latestValue.current.bairro,
            cidade: result.cidade || latestValue.current.cidade,
            uf: result.uf || latestValue.current.uf,
          });
        }
      }, 400);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="grid-3">
        <div className="form-group">
          <label className="form-label">
            CEP
            {cepLoading && (
              <span style={{ marginLeft: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                Consultando...
              </span>
            )}
          </label>
          <input
            className="input-plain"
            placeholder="00000-000"
            value={value.cep}
            onChange={(e) => handleCepChange(e.target.value)}
            maxLength={9}
            disabled={disabled}
            required={required && !disabled}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Logradouro</label>
          <input
            className="input-plain"
            placeholder="Rua, avenida ou praça"
            value={value.logradouro}
            onChange={(e) => onChange({ ...value, logradouro: e.target.value })}
            disabled={disabled}
            required={required && !disabled}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Número</label>
          <input
            className="input-plain"
            placeholder="Ex.: 120"
            value={value.numero}
            onChange={(e) => onChange({ ...value, numero: e.target.value })}
            disabled={disabled}
            required={required && !disabled}
          />
        </div>
      </div>

      <div className="grid-4">
        <div className="form-group">
          <label className="form-label">Complemento (opcional)</label>
          <input
            className="input-plain"
            placeholder="Apto, bloco..."
            value={value.complemento}
            onChange={(e) => onChange({ ...value, complemento: e.target.value })}
            disabled={disabled}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Bairro</label>
          <input
            className="input-plain"
            placeholder="Ex.: Centro"
            value={value.bairro}
            onChange={(e) => onChange({ ...value, bairro: e.target.value })}
            disabled={disabled}
            required={required && !disabled}
          />
        </div>

        <div className="form-group">
          <label className="form-label">Cidade</label>
          <input
            className="input-plain"
            placeholder="Ex.: Indaiatuba"
            value={value.cidade}
            onChange={(e) => onChange({ ...value, cidade: e.target.value })}
            disabled={disabled}
            required={required && !disabled}
          />
        </div>

        <div className="form-group">
          <label className="form-label">UF</label>
          <input
            className="input-plain"
            maxLength={2}
            placeholder="SP"
            value={value.uf}
            onChange={(e) => onChange({ ...value, uf: e.target.value.toUpperCase() })}
            disabled={disabled}
            required={required && !disabled}
          />
        </div>
      </div>
    </div>
  );
};
