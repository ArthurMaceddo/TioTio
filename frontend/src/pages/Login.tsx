import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { LogoTioTio, IconDoc, IconLock } from '../components/Icons';
import { Motorista } from '../types';

function formatarCpf(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export const Login: React.FC = () => {
  const [cpf, setCpf] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const { loginSuccess } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro('');
    setCarregando(true);
    try {
      const res = await apiFetch<{ token: string; motorista: Motorista }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ cpf, senha }),
      });
      loginSuccess(res.token, res.motorista);
      navigate('/');
    } catch (err: any) {
      setErro(err.message);
    } finally {
      setCarregando(false);
    }
  }

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      {/* Coluna Esquerda #1E3A5F */}
      <div
        style={{
          flex: 1,
          backgroundColor: 'var(--oxford-navy)',
          color: '#FFFFFF',
          padding: '44px 56px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <LogoTioTio />

        <div style={{ maxWidth: 480 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              background: 'rgba(255,255,255,0.08)',
              padding: '6px 14px',
              borderRadius: 999,
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: '0.06em',
              color: 'var(--golden-amber)',
              marginBottom: 20,
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--golden-amber)' }} />
            SUA ROTINA, MAIS SIMPLES
          </span>

          <h1 style={{ fontSize: 42, fontWeight: 700, lineHeight: 1.15, marginBottom: 18 }}>
            Tudo que você precisa para cuidar do seu transporte escolar.
          </h1>

          <p style={{ color: 'rgba(255,255,255,0.78)', fontSize: 16, marginBottom: 36 }}>
            Organize alunos, rotas, pagamentos, veículos e documentos em um só lugar.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>Rotas organizadas</div>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>
                Tenha os trajetos e alunos de cada rota sempre à mão.
              </div>
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>Financeiro sob controle</div>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>
                Acompanhe pagamentos, contratos e gastos sem complicação.
              </div>
            </div>
            <div>
              <div style={{ fontWeight: 600, fontSize: 15 }}>Nenhum detalhe esquecido</div>
              <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>
                Receba alertas sobre documentos e responsabilidades importantes.
              </div>
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
          FATEC Indaiatuba — Projeto Integrador
        </div>
      </div>

      {/* Coluna Direita Formulário */}
      <div
        style={{
          flex: 1,
          backgroundColor: 'var(--bright-snow)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 32,
        }}
      >
        <div
          className="card"
          style={{ width: '100%', maxWidth: 440, padding: '38px 34px', boxShadow: 'var(--shadow-md)' }}
        >
          <h2 style={{ fontSize: 26, fontWeight: 700, marginBottom: 6 }}>Bem-vindo de volta</h2>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 24 }}>
            Entre com seus dados para acessar o TioTio.
          </p>

          {erro && <div className="alert-error">{erro}</div>}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label">CPF</label>
              <div className="input-wrapper">
                <IconDoc />
                <input
                  type="text"
                  placeholder="000.000.000-00"
                  value={cpf}
                  onChange={(e) => setCpf(formatarCpf(e.target.value))}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Senha</label>
              <div className="input-wrapper">
                <IconLock />
                <input
                  type={mostrarSenha ? 'text' : 'password'}
                  placeholder="Digite sua senha"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha(!mostrarSenha)}
                  style={{ border: 'none', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}
                >
                  {mostrarSenha ? 'Ocultar' : 'Ver'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)' }}>
                <input type="checkbox" /> Lembrar de mim
              </label>
            </div>

            <button type="submit" className="btn btn-primary" disabled={carregando} style={{ width: '100%', height: 46 }}>
              {carregando ? 'Entrando...' : 'Entrar'}
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '4px 0' }}>
              <div style={{ flex: 1, height: 2, background: 'var(--golden-amber)', borderRadius: 2 }} />
              <span style={{ fontSize: 13, fontWeight: 700, color: '#D97706' }}>Ou</span>
              <div style={{ flex: 1, height: 2, background: 'var(--golden-amber)', borderRadius: 2 }} />
            </div>

            <Link to="/cadastro" className="btn btn-outline-amber" style={{ width: '100%', height: 46 }}>
              Cadastrar
            </Link>
          </form>
        </div>

        <div style={{ marginTop: 24, fontSize: 12, color: 'var(--text-muted)' }}>
          Arthur Macedo - Gabriel Piedade - Guilherme Henrique - Tiago Rodrigues
        </div>
      </div>
    </div>
  );
};
