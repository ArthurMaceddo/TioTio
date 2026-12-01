import fs from 'fs';
import path from 'path';
import { Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { limparDigitos } from '../utils/validators';
import { simularOcupacaoRota } from '../services/rotaOccupancy.service';

async function removerArquivoPdf(documentoUrl?: string | null): Promise<void> {
  if (!documentoUrl) return;
  const filename = path.basename(documentoUrl);
  if (!filename) return;
  const filePath = path.resolve(__dirname, '../../uploads', filename);
  try {
    await fs.promises.unlink(filePath);
  } catch (err: any) {
    if (err?.code !== 'ENOENT') {
      console.error('Erro ao remover arquivo PDF:', err);
    }
  }
}

class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface NovoResponsavelPayload {
  nome?: string;
  cpf?: string;
  telefone?: string;
  email?: string;
  endereco?: string;
}

interface NovoAlunoPayload {
  nome?: string;
  dataNascimento?: string;
  endereco?: string;
  escolaId?: number | string;
  status?: string;
}

function parseNestedPayload<T>(raw: unknown): T | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object') {
    return raw as T;
  }
  return null;
}

function parseUtcDate(value?: unknown): Date | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getTodayUtcDate(): Date {
  const isoDate = new Date().toISOString().slice(0, 10);
  return new Date(`${isoDate}T00:00:00.000Z`);
}

function addMonthsUtc(date: Date, months: number): Date {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth();
  const d = date.getUTCDate();
  const totalMonths = y * 12 + m + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(d, maxDay)));
}

function sugerirSemestre(dataInicio: Date): string {
  const ano = dataInicio.getUTCFullYear();
  const metade = dataInicio.getUTCMonth() < 6 ? 1 : 2;
  return `${ano}/${metade}`;
}

function gerarMesesSemestre(dataInicio: Date): string[] {
  const anoInicial = dataInicio.getUTCFullYear();
  const mesInicial = dataInicio.getUTCMonth();
  const meses: string[] = [];

  for (let i = 0; i < 6; i++) {
    const total = anoInicial * 12 + mesInicial + i;
    const ano = Math.floor(total / 12);
    const mes = (total % 12) + 1;
    meses.push(`${ano}-${String(mes).padStart(2, '0')}`);
  }

  return meses;
}

async function vincularAlunoNaRotaEmTransacao(
  tx: Prisma.TransactionClient,
  motoristaId: number,
  rotaId: number,
  alunoId: number,
  horarioEmbarqueEstimado?: unknown,
  enderecoEmbarque?: unknown,
  atualizarCamposExistentes = true,
): Promise<number> {
  const rota = await tx.rota.findFirst({
    where: { id: rotaId, motoristaId },
    include: {
      van: true,
      paradas: {
        include: {
          aluno: { select: { id: true, nome: true, escolaId: true } },
          escola: { select: { id: true, nome: true } },
        },
        orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
      },
    },
  });
  if (!rota) {
    throw new HttpError(404, 'Rota não encontrada.');
  }

  const aluno = await tx.aluno.findFirst({
    where: { id: alunoId, motoristaId },
    select: { id: true, nome: true, escolaId: true, endereco: true },
  });
  if (!aluno) {
    throw new HttpError(404, 'Aluno não encontrado.');
  }

  const paradaExistente = rota.paradas.find((p) => p.alunoId === alunoId);
  const horarioFinal =
    typeof horarioEmbarqueEstimado === 'string' && horarioEmbarqueEstimado.trim()
      ? horarioEmbarqueEstimado.trim()
      : '06:30';
  const enderecoFinal =
    typeof enderecoEmbarque === 'string' && enderecoEmbarque.trim()
      ? enderecoEmbarque.trim()
      : aluno.endereco;

  if (!paradaExistente) {
    const proximaOrdem = rota.paradas.length + 1;
    const tipoStop = rota.sentido === 'Volta' ? 'desembarque_aluno' : 'embarque_aluno';

    const simuladas = [
      ...rota.paradas,
      {
        id: Number.MAX_SAFE_INTEGER,
        ordem: proximaOrdem,
        tipo: tipoStop,
        alunoId: aluno.id,
        escolaId: null,
        aluno: { id: aluno.id, nome: aluno.nome, escolaId: aluno.escolaId },
        escola: null,
      },
    ];

    const sim = simularOcupacaoRota(simuladas, rota.van.quantidadeLugares);
    if (sim.paradaExcedida) {
      throw new HttpError(
        400,
        `Capacidade máxima do veículo atingida (${rota.van.quantidadeLugares} lugares) na parada #${sim.paradaExcedida.ordem} (${sim.paradaExcedida.descricao}).`,
      );
    }

    await tx.paradaRota.create({
      data: {
        rotaId: rota.id,
        ordem: proximaOrdem,
        tipo: tipoStop,
        alunoId: aluno.id,
        escolaId: null,
        horarioEstimado: horarioFinal,
        endereco: enderecoFinal,
      },
    });

    await tx.alunoRota.upsert({
      where: { alunoId_rotaId: { alunoId: aluno.id, rotaId: rota.id } },
      update: {
        ordemEmbarque: proximaOrdem,
        horarioEmbarqueEstimado: horarioFinal,
        enderecoEmbarque: enderecoFinal,
      },
      create: {
        alunoId: aluno.id,
        rotaId: rota.id,
        ordemEmbarque: proximaOrdem,
        horarioEmbarqueEstimado: horarioFinal,
        enderecoEmbarque: enderecoFinal,
      },
    });
  } else if (atualizarCamposExistentes) {
    await tx.paradaRota.update({
      where: { id: paradaExistente.id },
      data: {
        ...(horarioEmbarqueEstimado !== undefined ? { horarioEstimado: horarioFinal } : {}),
        ...(enderecoEmbarque !== undefined ? { endereco: enderecoFinal } : {}),
      },
    });
    await tx.alunoRota.upsert({
      where: { alunoId_rotaId: { alunoId: aluno.id, rotaId: rota.id } },
      update: {
        ...(horarioEmbarqueEstimado !== undefined ? { horarioEmbarqueEstimado: horarioFinal } : {}),
        ...(enderecoEmbarque !== undefined ? { enderecoEmbarque: enderecoFinal } : {}),
      },
      create: {
        alunoId: aluno.id,
        rotaId: rota.id,
        ordemEmbarque: paradaExistente.ordem,
        horarioEmbarqueEstimado: horarioFinal,
        enderecoEmbarque: enderecoFinal,
      },
    });
  }

  return rota.id;
}

export async function listarContratos(req: AuthRequest, res: Response): Promise<void> {
  const contratos = await prisma.contrato.findMany({
    where: { motoristaId: req.motoristaId! },
    include: {
      aluno: { select: { id: true, nome: true } },
      responsavel: { select: { id: true, nome: true, telefone: true } },
      rota: { select: { id: true, nome: true } },
      pagamentos: { orderBy: { mesReferencia: 'asc' } },
    },
    orderBy: { dataCriacao: 'desc' },
  });
  res.json(contratos);
}

export async function criarContrato(req: AuthRequest, res: Response): Promise<void> {
  const motoristaId = req.motoristaId!;
  const {
    alunoId,
    responsavelId,
    rotaId,
    valorMensal,
    status,
    linkAssinatura,
    dataAssinatura,
    semestre,
    dataInicio,
    dataFim,
    novoResponsavel,
    novoAluno,
    tipoResponsabilidade,
    horarioEmbarqueEstimado,
    enderecoEmbarque,
  } = req.body;
  const documentoUrl = req.file ? `/uploads/${req.file.filename}` : null;

  const valorMensalNum = Number(valorMensal);
  if (!valorMensal || Number.isNaN(valorMensalNum) || valorMensalNum <= 0) {
    res.status(400).json({ error: 'Informe um valor mensal válido maior que zero.' });
    return;
  }

  const novoRespPayload = parseNestedPayload<NovoResponsavelPayload>(novoResponsavel);
  const novoAlunoPayload = parseNestedPayload<NovoAlunoPayload>(novoAluno);

  if (!novoRespPayload && !responsavelId) {
    res.status(400).json({ error: 'Selecione um responsável ou informe os dados para cadastrar um novo.' });
    return;
  }

  if (!novoAlunoPayload && !alunoId) {
    res.status(400).json({ error: 'Selecione um aluno ou informe os dados para cadastrar um novo.' });
    return;
  }

  if (novoRespPayload) {
    const cpfLimpo = limparDigitos(String(novoRespPayload.cpf || ''));
    if (
      !novoRespPayload.nome?.trim() ||
      cpfLimpo.length !== 11 ||
      !novoRespPayload.telefone?.trim() ||
      !novoRespPayload.endereco?.trim()
    ) {
      res.status(400).json({ error: 'Preencha todos os dados válidos do novo responsável (nome, CPF de 11 dígitos, telefone e endereço).' });
      return;
    }
  }

  if (novoAlunoPayload) {
    const dataNasc = parseUtcDate(novoAlunoPayload.dataNascimento);
    if (
      !novoAlunoPayload.nome?.trim() ||
      !dataNasc ||
      !novoAlunoPayload.escolaId ||
      !novoAlunoPayload.endereco?.trim()
    ) {
      res.status(400).json({ error: 'Preencha todos os campos obrigatórios do novo aluno.' });
      return;
    }
  }

  const dataInicioDate = parseUtcDate(dataInicio) || getTodayUtcDate();
  const dataFimDate = parseUtcDate(dataFim) || addMonthsUtc(dataInicioDate, 6);
  const semestreFinal =
    typeof semestre === 'string' && semestre.trim()
      ? semestre.trim()
      : sugerirSemestre(dataInicioDate);
  const valorTotal = Number((valorMensalNum * 6).toFixed(2));
  const meses = gerarMesesSemestre(dataInicioDate);
  const responsabilidadeFinal =
    typeof tipoResponsabilidade === 'string' && tipoResponsabilidade.trim()
      ? tipoResponsabilidade.trim()
      : 'Financeiro';

  try {
    const contrato = await prisma.$transaction(async (tx) => {
      let finalResponsavelId: number;

      if (novoRespPayload) {
        const criadoResp = await tx.responsavelContratante.create({
          data: {
            motoristaId,
            nome: novoRespPayload.nome!.trim(),
            cpf: limparDigitos(String(novoRespPayload.cpf || '')),
            telefone: novoRespPayload.telefone!.trim(),
            email: novoRespPayload.email?.trim() ? novoRespPayload.email.trim() : null,
            endereco: novoRespPayload.endereco!.trim(),
          },
        });
        finalResponsavelId = criadoResp.id;
      } else {
        const respExistente = await tx.responsavelContratante.findFirst({
          where: { id: Number(responsavelId), motoristaId },
        });
        if (!respExistente) {
          throw new HttpError(404, 'Responsável contratante não encontrado.');
        }
        finalResponsavelId = respExistente.id;
      }

      let finalAlunoId: number;
      let finalAlunoEndereco: string;

      if (novoAlunoPayload) {
        const escolaExistente = await tx.escola.findFirst({
          where: { id: Number(novoAlunoPayload.escolaId), motoristaId },
        });
        if (!escolaExistente) {
          throw new HttpError(404, 'Escola selecionada não encontrada.');
        }

        const criadoAluno = await tx.aluno.create({
          data: {
            motoristaId,
            escolaId: escolaExistente.id,
            nome: novoAlunoPayload.nome!.trim(),
            dataNascimento: parseUtcDate(novoAlunoPayload.dataNascimento)!,
            endereco: novoAlunoPayload.endereco!.trim(),
            status: novoAlunoPayload.status || 'ativo',
          },
        });
        finalAlunoId = criadoAluno.id;
        finalAlunoEndereco = criadoAluno.endereco;

        await tx.alunoResponsavel.upsert({
          where: {
            alunoId_responsavelId: {
              alunoId: finalAlunoId,
              responsavelId: finalResponsavelId,
            },
          },
          update: { tipoResponsabilidade: responsabilidadeFinal },
          create: {
            alunoId: finalAlunoId,
            responsavelId: finalResponsavelId,
            tipoResponsabilidade: responsabilidadeFinal,
          },
        });
      } else {
        const alunoExistente = await tx.aluno.findFirst({
          where: { id: Number(alunoId), motoristaId },
        });
        if (!alunoExistente) {
          throw new HttpError(404, 'Aluno não encontrado.');
        }
        finalAlunoId = alunoExistente.id;
        finalAlunoEndereco = alunoExistente.endereco;

        if (novoRespPayload) {
          await tx.alunoResponsavel.upsert({
            where: {
              alunoId_responsavelId: {
                alunoId: finalAlunoId,
                responsavelId: finalResponsavelId,
              },
            },
            update: { tipoResponsabilidade: responsabilidadeFinal },
            create: {
              alunoId: finalAlunoId,
              responsavelId: finalResponsavelId,
              tipoResponsabilidade: responsabilidadeFinal,
            },
          });
        }
      }

      let finalRotaId: number | null = null;
      if (rotaId) {
        finalRotaId = await vincularAlunoNaRotaEmTransacao(
          tx,
          motoristaId,
          Number(rotaId),
          finalAlunoId,
          horarioEmbarqueEstimado,
          enderecoEmbarque || finalAlunoEndereco,
          true,
        );
      }

      const contratoCriado = await tx.contrato.create({
        data: {
          motoristaId,
          alunoId: finalAlunoId,
          responsavelId: finalResponsavelId,
          rotaId: finalRotaId,
          semestre: semestreFinal,
          dataInicio: dataInicioDate,
          dataFim: dataFimDate,
          valorMensal: valorMensalNum,
          valorTotal,
          status: status || 'pendente',
          linkAssinatura: linkAssinatura || null,
          documentoUrl,
          dataAssinatura:
            status === 'assinado' && !dataAssinatura
              ? new Date()
              : dataAssinatura
                ? new Date(dataAssinatura)
                : null,
        },
      });

      await tx.pagamento.createMany({
        data: meses.map((mesReferencia) => ({
          contratoId: contratoCriado.id,
          mesReferencia,
          valor: valorMensalNum,
          status: 'pago',
          dataPagamento: dataInicioDate,
        })),
      });

      return tx.contrato.findUniqueOrThrow({
        where: { id: contratoCriado.id },
        include: {
          aluno: true,
          responsavel: true,
          rota: true,
          pagamentos: { orderBy: { mesReferencia: 'asc' } },
        },
      });
    });

    res.status(201).json(contrato);
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export async function atualizarContrato(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const motoristaId = req.motoristaId!;
  const existente = await prisma.contrato.findFirst({ where: { id, motoristaId } });
  if (!existente) {
    res.status(404).json({ error: 'Contrato não encontrado.' });
    return;
  }

  const {
    alunoId,
    responsavelId,
    rotaId,
    valorMensal,
    status,
    linkAssinatura,
    dataAssinatura,
    semestre,
    dataInicio,
    dataFim,
    horarioEmbarqueEstimado,
    enderecoEmbarque,
    removerDocumento,
  } = req.body;
  const deveRemoverDocumento = removerDocumento === 'true' || removerDocumento === true;
  const documentoAnteriorUrl = existente.documentoUrl;
  const documentoUrl = req.file
    ? `/uploads/${req.file.filename}`
    : deveRemoverDocumento
      ? null
      : existente.documentoUrl;

  const novoValorMensal = valorMensal ? Number(valorMensal) : existente.valorMensal;
  if (Number.isNaN(novoValorMensal) || novoValorMensal <= 0) {
    res.status(400).json({ error: 'Informe um valor mensal válido maior que zero.' });
    return;
  }

  const novoValorTotal = Number((novoValorMensal * 6).toFixed(2));
  const novaDataInicio = parseUtcDate(dataInicio) || existente.dataInicio;
  const novaDataFim =
    parseUtcDate(dataFim) ||
    (dataInicio ? addMonthsUtc(novaDataInicio, 6) : existente.dataFim);
  const novoSemestre =
    typeof semestre === 'string' && semestre.trim()
      ? semestre.trim()
      : existente.semestre || sugerirSemestre(novaDataInicio);

  const finalAlunoId = alunoId ? Number(alunoId) : existente.alunoId;
  const finalResponsavelId = responsavelId ? Number(responsavelId) : existente.responsavelId;
  const finalRotaId =
    rotaId !== undefined ? (rotaId ? Number(rotaId) : null) : existente.rotaId;

  try {
    const atualizado = await prisma.$transaction(async (tx) => {
      if (finalRotaId && (rotaId !== undefined || horarioEmbarqueEstimado !== undefined || enderecoEmbarque !== undefined)) {
        await vincularAlunoNaRotaEmTransacao(
          tx,
          motoristaId,
          finalRotaId,
          finalAlunoId,
          horarioEmbarqueEstimado,
          enderecoEmbarque,
          true,
        );
      }

      return tx.contrato.update({
        where: { id },
        data: {
          alunoId: finalAlunoId,
          responsavelId: finalResponsavelId,
          rotaId: finalRotaId,
          semestre: novoSemestre,
          dataInicio: novaDataInicio,
          dataFim: novaDataFim,
          valorMensal: novoValorMensal,
          valorTotal: novoValorTotal,
          status: status || existente.status,
          linkAssinatura: linkAssinatura !== undefined ? linkAssinatura || null : existente.linkAssinatura,
          documentoUrl,
          dataAssinatura:
            status === 'assinado' && !dataAssinatura && !existente.dataAssinatura
              ? new Date()
              : dataAssinatura
                ? new Date(dataAssinatura)
                : existente.dataAssinatura,
        },
        include: {
          aluno: true,
          responsavel: true,
          rota: true,
          pagamentos: { orderBy: { mesReferencia: 'asc' } },
        },
      });
    });

    if ((req.file || deveRemoverDocumento) && documentoAnteriorUrl && documentoAnteriorUrl !== documentoUrl) {
      await removerArquivoPdf(documentoAnteriorUrl);
    }

    res.json(atualizado);
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export async function removerDocumentoContrato(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.contrato.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Contrato não encontrado.' });
    return;
  }

  await removerArquivoPdf(existente.documentoUrl);

  const atualizado = await prisma.contrato.update({
    where: { id },
    data: { documentoUrl: null },
    include: {
      aluno: true,
      responsavel: true,
      rota: true,
      pagamentos: { orderBy: { mesReferencia: 'asc' } },
    },
  });

  res.json(atualizado);
}

export async function excluirContrato(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.contrato.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Contrato não encontrado.' });
    return;
  }
  await prisma.contrato.delete({ where: { id } });
  await removerArquivoPdf(existente.documentoUrl);
  res.status(204).send();
}

export async function criarPagamento(req: AuthRequest, res: Response): Promise<void> {
  const contratoId = Number(req.params.id);
  const { mesReferencia, valor, status } = req.body;

  const contrato = await prisma.contrato.findFirst({
    where: { id: contratoId, motoristaId: req.motoristaId! },
  });
  if (!contrato) {
    res.status(404).json({ error: 'Contrato não encontrado.' });
    return;
  }

  const statusFinal = status || 'pago';

  try {
    const pagamento = await prisma.pagamento.create({
      data: {
        contratoId,
        mesReferencia,
        valor: Number(valor || contrato.valorMensal),
        status: statusFinal,
        dataPagamento: statusFinal === 'pago' ? new Date() : null,
      },
    });
    res.status(201).json(pagamento);
  } catch {
    res.status(409).json({ error: 'Já existe uma parcela lançada para este mês de referência.' });
  }
}

export async function alternarStatusPagamento(req: AuthRequest, res: Response): Promise<void> {
  const pagamentoId = Number(req.params.pagamentoId);
  const pagamento = await prisma.pagamento.findUnique({
    where: { id: pagamentoId },
    include: { contrato: true },
  });

  if (!pagamento || pagamento.contrato.motoristaId !== req.motoristaId!) {
    res.status(404).json({ error: 'Pagamento não encontrado.' });
    return;
  }

  const novoStatus = pagamento.status === 'pago' ? 'pendente' : 'pago';
  const atualizado = await prisma.pagamento.update({
    where: { id: pagamentoId },
    data: {
      status: novoStatus,
      dataPagamento: novoStatus === 'pago' ? new Date() : null,
    },
  });

  res.json(atualizado);
}
