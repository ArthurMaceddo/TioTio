import { Response } from 'express';
import { Prisma } from '@prisma/client';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import {
  formatarEnderecoEscola,
  simularOcupacaoRota,
} from '../services/rotaOccupancy.service';

class HttpError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

const ROTA_INCLUDE = {
  van: true,
  alunos: {
    include: { aluno: { include: { escola: true } } },
    orderBy: { ordemEmbarque: 'asc' as const },
  },
  paradas: {
    include: {
      aluno: { include: { escola: true } },
      escola: true,
    },
    orderBy: [{ ordem: 'asc' as const }, { id: 'asc' as const }],
  },
};

type RotaCompleta = Prisma.RotaGetPayload<{ include: typeof ROTA_INCLUDE }>;

function enriquecerRota(rota: RotaCompleta) {
  const sim = simularOcupacaoRota(rota.paradas, rota.van.quantidadeLugares);
  const paradasComSimulacao = rota.paradas.map((p, idx) => ({
    ...p,
    ocupacaoAposParada: sim.porParada[idx]?.ocupacaoAposParada ?? 0,
    alunosMovimentados: sim.porParada[idx]?.alunosMovimentados ?? 0,
  }));

  return {
    ...rota,
    paradas: paradasComSimulacao,
    ocupacaoPico: sim.ocupacaoPico,
    totalAlunosUnicos: sim.totalAlunosUnicos,
  };
}

async function normalizarOrdemParadas(tx: Prisma.TransactionClient, rotaId: number) {
  const paradas = await tx.paradaRota.findMany({
    where: { rotaId },
    orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
  });

  for (let i = 0; i < paradas.length; i++) {
    const novaOrdem = i + 1;
    if (paradas[i].ordem !== novaOrdem) {
      await tx.paradaRota.update({
        where: { id: paradas[i].id },
        data: { ordem: novaOrdem },
      });
    }
    if (paradas[i].alunoId) {
      await tx.alunoRota.updateMany({
        where: { rotaId, alunoId: paradas[i].alunoId! },
        data: { ordemEmbarque: novaOrdem },
      });
    }
  }
}

export async function listarRotas(req: AuthRequest, res: Response): Promise<void> {
  const rotas = await prisma.rota.findMany({
    where: { motoristaId: req.motoristaId! },
    include: ROTA_INCLUDE,
    orderBy: { id: 'asc' },
  });
  res.json(rotas.map(enriquecerRota));
}

export async function criarRota(req: AuthRequest, res: Response): Promise<void> {
  const { vanId, nome, turno, sentido, kmEstimado } = req.body;
  const van = await prisma.van.findFirst({
    where: { id: Number(vanId), motoristaId: req.motoristaId! },
  });
  if (!van) {
    res.status(400).json({ error: 'Veículo inválido para este motorista.' });
    return;
  }

  const sentidoNormalizado = sentido === 'Volta' ? 'Volta' : 'Ida';

  const rota = await prisma.rota.create({
    data: {
      motoristaId: req.motoristaId!,
      vanId: van.id,
      nome: String(nome || '').trim(),
      turno: String(turno || 'Manhã'),
      sentido: sentidoNormalizado,
      kmEstimado: Number(kmEstimado || 0),
    },
    include: ROTA_INCLUDE,
  });
  res.status(201).json(enriquecerRota(rota));
}

export async function atualizarRota(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.rota.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Rota não encontrada.' });
    return;
  }

  const { vanId, nome, turno, sentido, kmEstimado } = req.body;
  const atualizada = await prisma.rota.update({
    where: { id },
    data: {
      vanId: vanId ? Number(vanId) : existente.vanId,
      nome: nome ?? existente.nome,
      turno: turno ?? existente.turno,
      sentido: sentido === 'Volta' ? 'Volta' : sentido === 'Ida' ? 'Ida' : existente.sentido,
      kmEstimado: kmEstimado !== undefined ? Number(kmEstimado || 0) : existente.kmEstimado,
    },
    include: ROTA_INCLUDE,
  });
  res.json(enriquecerRota(atualizada));
}

export async function adicionarParadaRota(req: AuthRequest, res: Response): Promise<void> {
  const rotaId = Number(req.params.id);
  const motoristaId = req.motoristaId!;
  const { tipo, alunoId, escolaId, ordem, horarioEstimado, endereco } = req.body;

  try {
    const rotaAtualizada = await prisma.$transaction(async (tx) => {
      const rota = await tx.rota.findFirst({
        where: { id: rotaId, motoristaId },
        include: ROTA_INCLUDE,
      });

      if (!rota) {
        throw new HttpError(404, 'Rota não encontrada.');
      }

      const isSchoolStop =
        tipo === 'desembarque_escola' ||
        tipo === 'embarque_escola' ||
        (!alunoId && Boolean(escolaId));

      const tipoFinal = isSchoolStop
        ? tipo === 'embarque_escola' || tipo === 'desembarque_escola'
          ? tipo
          : rota.sentido === 'Volta'
            ? 'embarque_escola'
            : 'desembarque_escola'
        : tipo === 'desembarque_aluno' || tipo === 'embarque_aluno'
          ? tipo
          : rota.sentido === 'Volta'
            ? 'desembarque_aluno'
            : 'embarque_aluno';

      const targetOrdemRaw = Number(ordem);
      const maxOrdem = rota.paradas.length + 1;
      const targetOrdem =
        Number.isInteger(targetOrdemRaw) && targetOrdemRaw >= 1
          ? Math.min(targetOrdemRaw, maxOrdem)
          : maxOrdem;

      let alunoObj: { id: number; nome: string; escolaId: number; endereco: string } | null = null;
      let escolaObj: { id: number; nome: string } | null = null;
      let enderecoFinal = typeof endereco === 'string' ? endereco.trim() : '';

      if (tipoFinal === 'embarque_aluno' || tipoFinal === 'desembarque_aluno') {
        if (!alunoId) {
          throw new HttpError(400, 'Selecione o aluno para esta parada.');
        }
        const aluno = await tx.aluno.findFirst({
          where: { id: Number(alunoId), motoristaId },
          include: { escola: true },
        });
        if (!aluno) {
          throw new HttpError(404, 'Aluno não encontrado.');
        }
        alunoObj = aluno;
        if (!enderecoFinal) enderecoFinal = aluno.endereco;
      } else {
        if (!escolaId) {
          throw new HttpError(400, 'Selecione a escola para esta parada.');
        }
        const escola = await tx.escola.findFirst({
          where: { id: Number(escolaId), motoristaId },
        });
        if (!escola) {
          throw new HttpError(404, 'Escola não encontrada.');
        }
        escolaObj = escola;
        if (!enderecoFinal) enderecoFinal = formatarEnderecoEscola(escola);
      }

      const horarioFinal =
        typeof horarioEstimado === 'string' && horarioEstimado.trim()
          ? horarioEstimado.trim()
          : isSchoolStop
            ? '07:00'
            : '06:30';

      // Monta lista simulada inserindo a nova parada na posição targetOrdem
      const simuladas = rota.paradas.map((p) => ({
        ...p,
        ordem: p.ordem >= targetOrdem ? p.ordem + 1 : p.ordem,
      }));
      simuladas.push({
        id: Number.MAX_SAFE_INTEGER,
        rotaId,
        ordem: targetOrdem,
        tipo: tipoFinal,
        alunoId: alunoObj ? alunoObj.id : null,
        escolaId: escolaObj ? escolaObj.id : null,
        horarioEstimado: horarioFinal,
        endereco: enderecoFinal,
        aluno: alunoObj as any,
        escola: escolaObj as any,
      });

      const sim = simularOcupacaoRota(simuladas, rota.van.quantidadeLugares);
      if (sim.paradaExcedida) {
        throw new HttpError(
          400,
          `Capacidade máxima do veículo atingida (${rota.van.quantidadeLugares} lugares) na parada #${sim.paradaExcedida.ordem} (${sim.paradaExcedida.descricao}: ${sim.paradaExcedida.ocupacao} passageiros a bordo). Adicione um desembarque em escola intermediário antes deste ponto.`,
        );
      }

      // Desloca paradas existentes com ordem >= targetOrdem
      await tx.paradaRota.updateMany({
        where: { rotaId, ordem: { gte: targetOrdem } },
        data: { ordem: { increment: 1 } },
      });

      await tx.paradaRota.create({
        data: {
          rotaId,
          ordem: targetOrdem,
          tipo: tipoFinal,
          alunoId: alunoObj ? alunoObj.id : null,
          escolaId: escolaObj ? escolaObj.id : null,
          horarioEstimado: horarioFinal,
          endereco: enderecoFinal,
        },
      });

      if (alunoObj) {
        await tx.alunoRota.upsert({
          where: { alunoId_rotaId: { alunoId: alunoObj.id, rotaId } },
          update: {
            ordemEmbarque: targetOrdem,
            horarioEmbarqueEstimado: horarioFinal,
            enderecoEmbarque: enderecoFinal,
          },
          create: {
            alunoId: alunoObj.id,
            rotaId,
            ordemEmbarque: targetOrdem,
            horarioEmbarqueEstimado: horarioFinal,
            enderecoEmbarque: enderecoFinal,
          },
        });
      }

      await normalizarOrdemParadas(tx, rotaId);

      return tx.rota.findUniqueOrThrow({
        where: { id: rotaId },
        include: ROTA_INCLUDE,
      });
    });

    res.status(201).json(enriquecerRota(rotaAtualizada));
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export async function reordenarParadasRota(req: AuthRequest, res: Response): Promise<void> {
  const rotaId = Number(req.params.id);
  const motoristaId = req.motoristaId!;
  const { paradaId, direcao, novaOrdem, ordemIds } = req.body;

  try {
    const rotaAtualizada = await prisma.$transaction(async (tx) => {
      const rota = await tx.rota.findFirst({
        where: { id: rotaId, motoristaId },
        include: ROTA_INCLUDE,
      });

      if (!rota) {
        throw new HttpError(404, 'Rota não encontrada.');
      }

      let reordenadas = [...rota.paradas];

      if (Array.isArray(ordemIds) && ordemIds.length === reordenadas.length) {
        const byId = new Map(reordenadas.map((p) => [p.id, p]));
        const mapped = ordemIds.map((pid: number) => byId.get(Number(pid))).filter(Boolean) as typeof reordenadas;
        if (mapped.length !== reordenadas.length) {
          throw new HttpError(400, 'Lista de paradas inválida para reordenação.');
        }
        reordenadas = mapped;
      } else if (paradaId) {
        const idx = reordenadas.findIndex((p) => p.id === Number(paradaId));
        if (idx === -1) {
          throw new HttpError(404, 'Parada não encontrada na rota.');
        }

        let targetIdx = idx;
        if (direcao === 'up') {
          targetIdx = Math.max(0, idx - 1);
        } else if (direcao === 'down') {
          targetIdx = Math.min(reordenadas.length - 1, idx + 1);
        } else if (novaOrdem !== undefined) {
          targetIdx = Math.max(0, Math.min(reordenadas.length - 1, Number(novaOrdem) - 1));
        }

        if (targetIdx !== idx) {
          const [moved] = reordenadas.splice(idx, 1);
          reordenadas.splice(targetIdx, 0, moved);
        }
      } else {
        throw new HttpError(400, 'Informe paradaId/direcao ou ordemIds para reordenar.');
      }

      const simuladas = reordenadas.map((p, idx) => ({
        ...p,
        ordem: idx + 1,
      }));

      const sim = simularOcupacaoRota(simuladas, rota.van.quantidadeLugares);
      if (sim.paradaExcedida) {
        throw new HttpError(
          400,
          `Reordenação bloqueada: a capacidade máxima (${rota.van.quantidadeLugares} lugares) seria excedida na parada #${sim.paradaExcedida.ordem} (${sim.paradaExcedida.descricao}: ${sim.paradaExcedida.ocupacao} passageiros).`,
        );
      }

      for (let i = 0; i < simuladas.length; i++) {
        const p = simuladas[i];
        await tx.paradaRota.update({
          where: { id: p.id },
          data: { ordem: i + 1 },
        });
        if (p.alunoId) {
          await tx.alunoRota.updateMany({
            where: { rotaId, alunoId: p.alunoId },
            data: { ordemEmbarque: i + 1 },
          });
        }
      }

      return tx.rota.findUniqueOrThrow({
        where: { id: rotaId },
        include: ROTA_INCLUDE,
      });
    });

    res.json(enriquecerRota(rotaAtualizada));
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

export async function removerParadaRota(req: AuthRequest, res: Response): Promise<void> {
  const rotaId = Number(req.params.id);
  const paradaId = Number(req.params.paradaId);
  const motoristaId = req.motoristaId!;

  try {
    const rotaAtualizada = await prisma.$transaction(async (tx) => {
      const rota = await tx.rota.findFirst({
        where: { id: rotaId, motoristaId },
        include: ROTA_INCLUDE,
      });

      if (!rota) {
        throw new HttpError(404, 'Rota não encontrada.');
      }

      const alvo = rota.paradas.find((p) => p.id === paradaId);
      if (!alvo) {
        throw new HttpError(404, 'Parada não encontrada.');
      }

      const restantes = rota.paradas
        .filter((p) => p.id !== paradaId)
        .map((p, idx) => ({ ...p, ordem: idx + 1 }));

      const sim = simularOcupacaoRota(restantes, rota.van.quantidadeLugares);
      if (sim.paradaExcedida) {
        throw new HttpError(
          400,
          `Não é possível remover esta parada porque a ocupação excederia ${rota.van.quantidadeLugares} lugares na parada #${sim.paradaExcedida.ordem} (${sim.paradaExcedida.descricao}).`,
        );
      }

      await tx.paradaRota.delete({ where: { id: paradaId } });

      if (alvo.alunoId) {
        const aindaTemParada = restantes.some((p) => p.alunoId === alvo.alunoId);
        if (!aindaTemParada) {
          await tx.alunoRota.deleteMany({
            where: { rotaId, alunoId: alvo.alunoId },
          });
        }
      }

      await normalizarOrdemParadas(tx, rotaId);

      return tx.rota.findUniqueOrThrow({
        where: { id: rotaId },
        include: ROTA_INCLUDE,
      });
    });

    res.json(enriquecerRota(rotaAtualizada));
  } catch (err) {
    if (err instanceof HttpError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    throw err;
  }
}

// Endpoints legados mantidos com validação dinâmica de ocupação e sincronização de ParadaRota
export async function adicionarAlunoRota(req: AuthRequest, res: Response): Promise<void> {
  req.body = {
    ...req.body,
    ordem: req.body.ordemEmbarque ?? req.body.ordem,
    horarioEstimado: req.body.horarioEmbarqueEstimado ?? req.body.horarioEstimado,
    endereco: req.body.enderecoEmbarque ?? req.body.endereco,
  };
  await adicionarParadaRota(req, res);
}

export async function removerAlunoRota(req: AuthRequest, res: Response): Promise<void> {
  const rotaId = Number(req.params.id);
  const alunoId = Number(req.params.alunoId);
  const motoristaId = req.motoristaId!;

  const rota = await prisma.rota.findFirst({ where: { id: rotaId, motoristaId } });
  if (!rota) {
    res.status(404).json({ error: 'Rota não encontrada.' });
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.paradaRota.deleteMany({ where: { rotaId, alunoId } });
    await tx.alunoRota.deleteMany({ where: { rotaId, alunoId } });
    await normalizarOrdemParadas(tx, rotaId);
  });

  res.status(204).send();
}

export async function excluirRota(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.rota.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Rota não encontrada.' });
    return;
  }
  await prisma.rota.delete({ where: { id } });
  res.status(204).send();
}
