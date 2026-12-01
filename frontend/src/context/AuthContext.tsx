import React, { createContext, useContext, useState, useEffect } from 'react';
import { Motorista } from '../types';
import { apiFetch } from '../services/api';

interface AuthContextType {
  motorista: Motorista | null;
  token: string | null;
  loading: boolean;
  loginSuccess: (token: string, motorista: Motorista) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [motorista, setMotorista] = useState<Motorista | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('tiotio_token'));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function carregarPerfil() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const perfil = await apiFetch<Motorista>('/auth/me');
        setMotorista(perfil);
      } catch {
        localStorage.removeItem('tiotio_token');
        setToken(null);
        setMotorista(null);
      } finally {
        setLoading(false);
      }
    }
    carregarPerfil();
  }, [token]);

  function loginSuccess(newToken: string, user: Motorista) {
    localStorage.setItem('tiotio_token', newToken);
    setToken(newToken);
    setMotorista(user);
  }

  function logout() {
    localStorage.removeItem('tiotio_token');
    setToken(null);
    setMotorista(null);
  }

  return (
    <AuthContext.Provider value={{ motorista, token, loading, loginSuccess, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
