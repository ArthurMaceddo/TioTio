import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { Cadastro } from './pages/Cadastro';
import { Dashboard } from './pages/Dashboard';
import { Veiculos } from './pages/Veiculos';
import { VeiculoForm } from './pages/VeiculoForm';
import { Alunos } from './pages/Alunos';
import { AlunoForm } from './pages/AlunoForm';
import { Responsaveis } from './pages/Responsaveis';
import { ResponsavelForm } from './pages/ResponsavelForm';
import { Contratos } from './pages/Contratos';
import { ContratoForm } from './pages/ContratoForm';
import { Escolas } from './pages/Escolas';
import { EscolaForm } from './pages/EscolaForm';
import { Rotas } from './pages/Rotas';
import { RotaForm } from './pages/RotaForm';
import { Gastos } from './pages/Gastos';
import { GastoForm } from './pages/GastoForm';
import { Notificacoes } from './pages/Notificacoes';

const RotaPrivada: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, loading } = useAuth();
  if (loading) return <div style={{ padding: 32 }}>Carregando...</div>;
  return token ? <>{children}</> : <Navigate to="/login" replace />;
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Cadastro />} />
            <Route
              path="/"
              element={
                <RotaPrivada>
                  <Layout />
                </RotaPrivada>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="veiculos" element={<Veiculos />} />
              <Route path="veiculos/novo" element={<VeiculoForm />} />
              <Route path="veiculos/:id/editar" element={<VeiculoForm />} />
              <Route path="alunos" element={<Alunos />} />
              <Route path="alunos/novo" element={<AlunoForm />} />
              <Route path="responsaveis" element={<Responsaveis />} />
              <Route path="responsaveis/novo" element={<ResponsavelForm />} />
              <Route path="responsaveis/:id/editar" element={<ResponsavelForm />} />
              <Route path="contratos" element={<Contratos />} />
              <Route path="contratos/novo" element={<ContratoForm />} />
              <Route path="contratos/:id/editar" element={<ContratoForm />} />
              <Route path="escolas" element={<Escolas />} />
              <Route path="escolas/novo" element={<EscolaForm />} />
              <Route path="escolas/:id/editar" element={<EscolaForm />} />
              <Route path="rotas" element={<Rotas />} />
              <Route path="rotas/novo" element={<RotaForm />} />
              <Route path="gastos" element={<Gastos />} />
              <Route path="gastos/novo" element={<GastoForm />} />
              <Route path="notificacoes" element={<Notificacoes />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;
