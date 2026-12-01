import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EscolaBase } from '../data/escolasIndaiatuba';
import { searchEscolas } from '../utils/escolaSearch';

interface Props {
  value: string;
  onChange: (nome: string) => void;
  onSelectEscola: (escola: EscolaBase) => void;
  required?: boolean;
  placeholder?: string;
}

const REDE_COLORS: Record<EscolaBase['rede'], string> = {
  Municipal: 'badge-blue',
  Estadual: 'badge-amber',
  Particular: 'badge-green',
};

export const EscolaCombobox: React.FC<Props> = ({
  value,
  onChange,
  onSelectEscola,
  required,
  placeholder = 'Ex.: Colégio Santa Clara',
}) => {
  const [suggestions, setSuggestions] = useState<EscolaBase[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const updateSuggestions = useCallback((query: string) => {
    const results = searchEscolas(query);
    setSuggestions(results);
    setShowDropdown(results.length > 0);
    setActiveIdx(-1);
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const v = e.target.value;
    onChange(v);
    updateSuggestions(v);
  }

  function handleSelect(escola: EscolaBase) {
    onChange(escola.nome);
    onSelectEscola(escola);
    setSuggestions([]);
    setShowDropdown(false);
  }

  function handleBlur() {
    closeTimer.current = setTimeout(() => {
      setShowDropdown(false);
    }, 160);
  }

  function handleFocus() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    if (value.trim().length >= 2) updateSuggestions(value);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      handleSelect(suggestions[activeIdx]);
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  }

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%' }}>
      <input
        ref={inputRef}
        className="input-plain"
        placeholder={placeholder}
        value={value}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        required={required}
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showDropdown}
      />

      {showDropdown && suggestions.length > 0 && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 4px)',
            left: 0,
            right: 0,
            zIndex: 999,
            background: 'var(--white, #fff)',
            border: '1px solid var(--border, #e2e8f0)',
            borderRadius: 'var(--radius-md, 8px)',
            boxShadow: '0 4px 16px rgba(0,0,0,0.10)',
            maxHeight: 288,
            overflowY: 'auto',
          }}
          onMouseDown={(e) => e.preventDefault()} // prevent blur before click
        >
          {suggestions.map((escola, idx) => (
            <div
              key={escola.nome}
              onClick={() => handleSelect(escola)}
              style={{
                padding: '10px 14px',
                cursor: 'pointer',
                borderBottom:
                  idx < suggestions.length - 1
                    ? '1px solid var(--border, #e2e8f0)'
                    : 'none',
                background:
                  idx === activeIdx
                    ? 'var(--surface, #f8fafc)'
                    : 'transparent',
                transition: 'background 0.1s',
              }}
              onMouseEnter={() => setActiveIdx(idx)}
            >
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 14,
                  color: 'var(--text, #1e293b)',
                  marginBottom: 2,
                }}
              >
                {escola.nome}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12,
                  color: 'var(--muted, #64748b)',
                }}
              >
                <span className={`badge ${REDE_COLORS[escola.rede]}`}>
                  {escola.rede}
                </span>
                <span>{escola.bairro}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
