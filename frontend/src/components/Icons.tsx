import React from 'react';

export const LogoTioTio: React.FC<{ subtitle?: boolean }> = ({ subtitle = false }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
    <div
      style={{
        width: 44,
        height: 44,
        borderRadius: 12,
        background: '#FFFFFF',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
      }}
    >
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#172033" strokeWidth="1.8">
        <rect x="2" y="6" width="18" height="11" rx="2.5" fill="#FBBF24" />
        <path d="M14 6v11M2 11h18" />
        <circle cx="6.5" cy="17.5" r="2" fill="#FFFFFF" />
        <circle cx="15.5" cy="17.5" r="2" fill="#FFFFFF" />
      </svg>
      <span
        style={{
          position: 'absolute',
          top: 5,
          right: 5,
          width: 7,
          height: 7,
          borderRadius: '50%',
          background: '#FBBF24',
        }}
      />
    </div>
    <div>
      <div style={{ color: '#FFFFFF', fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>TioTio</div>
      {subtitle && (
        <div style={{ color: 'rgba(255,255,255,0.65)', fontSize: 9.5, letterSpacing: '0.1em', marginTop: 2 }}>
          TRANSPORTE ESCOLAR
        </div>
      )}
    </div>
  </div>
);

export const IconDoc: React.FC<{ color?: string }> = ({ color = '#94A3B8' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8">
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <line x1="7" y1="9" x2="17" y2="9" />
    <line x1="7" y1="13" x2="13" y2="13" />
  </svg>
);

export const IconLock: React.FC<{ color?: string }> = ({ color = '#94A3B8' }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8">
    <rect x="4" y="11" width="16" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);
