import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../services/api';
import { Van } from '../types';
import { VehicleIdentificationFields } from '../components/VehicleIdentificationFields';
import { VehicleMaintenanceFields } from '../components/VehicleMaintenanceFields';
import { VehicleDocsFields } from '../components/VehicleDocsFields';
import {
  calculateDatesFromPlate,
  calculateEstimatedIpvaFromFipe,
  formatCurrencyNumber,
  parseCurrencyNumber,
} from '../utils/docsValidation';
import { formatKmNumber, parseKmNumber, validateMaintenanceKm } from '../utils/maintenanceValidation';
import { validatePlaca } from '../utils/vehicleValidation';

const formInicial = {
  placa: '',
  marca: '',
  modelo: '',
  valorFipe: '',
  ano: '2020',
  quantidadeLugares: '16',
  kmAtual: '',
  dataUltimaTrocaOleo: '',
  kmUltimaTrocaOleo: '',
  kmProximaTrocaOleo: '',
  dataUltimaVistoria: '',
  dataProximaVistoria: '',
  valorVistoria: '',
  ipvaIsento: false,
  dataVencimentoIpva: '',
  valorIpva: '',
  situacaoIpva: 'Quitado',
  dataVencimentoLicenciamento: '',
  valorLicenciamento: '',
  situacaoLicenciamento: 'Em dia',
};

function toDateInput(value?: string | null): string {
  return value ? value.slice(0, 10) : '';
}

export const VeiculoForm: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);
  const editandoId = id ? Number(id) : null;

  const [form, setForm] = useState({ ...formInicial });
  const [ipvaManualOverride, setIpvaManualOverride] = useState(false);
  const [carregando, setCarregando] = useState(isEditing);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!editandoId) return;
    let ativo = true;
    setCarregando(true);
    apiFetch<Van[]>('/vans')
      .then((lista) => {
        if (!ativo) return;
        const v = lista.find((item) => item.id === editandoId);
        if (!v) {
          setErro('Veículo não encontrado.');
          setCarregando(false);
          return;
        }
        const isento = Boolean(v.ipvaIsento || v.situacaoIpva.toLowerCase() === 'isento');
        const valorFipeFmt = formatCurrencyNumber(v.valorFipe);
        const valorIpvaFmt = isento ? '0,00' : formatCurrencyNumber(v.valorIpva);
        const expectedIpvaFmt = calculateEstimatedIpvaFromFipe(valorFipeFmt);
        setIpvaManualOverride(!isento && Boolean(valorIpvaFmt && valorIpvaFmt !== expectedIpvaFmt));
        setForm({
          placa: v.placa,
          marca: v.marca,
          modelo: v.modelo,
          valorFipe: valorFipeFmt,
          ano: String(v.ano),
          quantidadeLugares: String(v.quantidadeLugares),
          kmAtual: formatKmNumber(v.kmAtual),
          dataUltimaTrocaOleo: toDateInput(v.dataUltimaTrocaOleo),
          kmUltimaTrocaOleo: formatKmNumber(v.kmUltimaTrocaOleo),
          kmProximaTrocaOleo: formatKmNumber(v.kmProximaTrocaOleo),
          dataUltimaVistoria: toDateInput(v.dataUltimaVistoria),
          dataProximaVistoria: toDateInput(v.dataProximaVistoria),
          valorVistoria: formatCurrencyNumber(v.valorVistoria),
          ipvaIsento: isento,
          dataVencimentoIpva: isento ? '' : toDateInput(v.dataVencimentoIpva),
          valorIpva: valorIpvaFmt,
          situacaoIpva: isento ? 'Isento' : v.situacaoIpva,
          dataVencimentoLicenciamento: toDateInput(v.dataVencimentoLicenciamento),
          valorLicenciamento: formatCurrencyNumber(v.valorLicenciamento),
          situacaoLicenciamento: v.situacaoLicenciamento,
        });
        setCarregando(false);
      })
      .catch((err: any) => {
        if (!ativo) return;
        setErro(err?.message || 'Erro ao carregar veículo.');
        setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [editandoId]);

  function updateFormFields(updates: Partial<typeof form>) {
    if (updates.ipvaIsento === false) {
      setIpvaManualOverride(false);
    } else if (updates.valorIpva !== undefined && !updates.ipvaIsento) {
      setIpvaManualOverride(true);
    }

    setForm((prev) => {
      const next = { ...prev, ...updates };
      if (updates.placa !== undefined) {
        const docDates = calculateDatesFromPlate(
          next.placa,
          next.situacaoIpva,
          next.situacaoLicenciamento,
        );
        if (!next.ipvaIsento) {
          next.dataVencimentoIpva = docDates.dataVencimentoIpva;
        }
        next.dataVencimentoLicenciamento = docDates.dataVencimentoLicenciamento;
      }
      if (updates.valorFipe !== undefined && !next.ipvaIsento && !ipvaManualOverride) {
        next.valorIpva = calculateEstimatedIpvaFromFipe(next.valorFipe);
      }
      return next;
    });
  }

  async function handleSalvar(e: React.FormEvent) {
    e.preventDefault();
    setErro('');

    const placaErro = validatePlaca(form.placa);
    if (placaErro) {
      setErro(placaErro);
      return;
    }
    if (!form.marca.trim() || !form.modelo.trim()) {
      setErro('Informe a marca e o modelo do veículo.');
      return;
    }
    const manutencaoErro = validateMaintenanceKm(form);
    if (manutencaoErro) {
      setErro(manutencaoErro);
      return;
    }
    if ((!form.ipvaIsento && !form.dataVencimentoIpva) || !form.dataVencimentoLicenciamento) {
      setErro('Informe uma placa válida para calcular os vencimentos de IPVA e licenciamento.');
      return;
    }

    try {
      setSalvando(true);
      const payload = {
        ...form,
        placa: form.placa.trim().toUpperCase(),
        marca: form.marca.trim(),
        modelo: form.modelo.trim(),
        ano: Number(form.ano),
        quantidadeLugares: Number(form.quantidadeLugares),
        valorFipe: parseCurrencyNumber(form.valorFipe),
        kmAtual: parseKmNumber(form.kmAtual) ?? 0,
        kmUltimaTrocaOleo: parseKmNumber(form.kmUltimaTrocaOleo),
        kmProximaTrocaOleo: parseKmNumber(form.kmProximaTrocaOleo) ?? 0,
        valorVistoria: parseCurrencyNumber(form.valorVistoria),
        ipvaIsento: form.ipvaIsento,
        dataVencimentoIpva: form.ipvaIsento ? null : form.dataVencimentoIpva,
        valorIpva: form.ipvaIsento ? 0 : parseCurrencyNumber(form.valorIpva),
        situacaoIpva: form.ipvaIsento ? 'Isento' : form.situacaoIpva,
        valorLicenciamento: parseCurrencyNumber(form.valorLicenciamento),
        dataUltimaTrocaOleo: form.dataUltimaTrocaOleo || null,
        dataUltimaVistoria: form.dataUltimaVistoria || null,
        dataProximaVistoria: form.dataProximaVistoria || null,
      };

      if (editandoId !== null) {
        await apiFetch(`/vans/${editandoId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/vans', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      navigate('/veiculos');
    } catch (err: any) {
      setErro(err?.message || 'Erro ao salvar veículo.');
      setSalvando(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isEditing ? 'Editar veículo' : 'Novo veículo'}</h1>
          <p className="page-subtitle">
            {isEditing
              ? 'Atualize identificação, manutenção e documentação do veículo.'
              : 'Cadastre uma nova van escolar com manutenção e documentação.'}
          </p>
        </div>
        <Link to="/veiculos" className="btn btn-secondary">
          Voltar para veículos
        </Link>
      </div>

      {erro && <div className="alert-error">{erro}</div>}

      {carregando ? (
        <div className="card">Carregando dados do veículo...</div>
      ) : (
        <form className="card" onSubmit={handleSalvar} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h3 style={{ fontSize: 16 }}>{isEditing ? 'Dados do veículo' : 'Cadastrar novo veículo'}</h3>

          <div>
            <h4 style={{ fontSize: 14, marginBottom: 10, color: 'var(--text-muted)' }}>Identificação</h4>
            <VehicleIdentificationFields
              values={form}
              onChange={updateFormFields}
              syncKey={editandoId ?? 'novo'}
            />
          </div>

          <div>
            <h4 style={{ fontSize: 14, marginBottom: 10, color: 'var(--text-muted)' }}>Manutenção</h4>
            <VehicleMaintenanceFields
              values={form}
              onChange={updateFormFields}
              syncKey={editandoId ?? 'novo'}
            />
          </div>

          <div>
            <h4 style={{ fontSize: 14, marginBottom: 10, color: 'var(--text-muted)' }}>Vistorias e Documentação</h4>
            <VehicleDocsFields
              values={form}
              onChange={updateFormFields}
            />
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <button type="submit" className="btn btn-primary" disabled={salvando}>
              {salvando ? 'Salvando...' : isEditing ? 'Salvar alterações' : 'Salvar veículo'}
            </button>
            <Link to="/veiculos" className="btn btn-secondary">
              Cancelar
            </Link>
          </div>
        </form>
      )}
    </div>
  );
};
