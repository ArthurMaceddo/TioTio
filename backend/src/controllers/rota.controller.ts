import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';

export async function listarRotas(req: AuthRequest, res: Response): Promise<void> {
  const rotas = await prisma.rota.findMany({
    where: { motoristaId: req.motoristaId! },
    include: {
      van: true,
      alunos: {
        include: { aluno: { include: { escola: true } } },
        orderBy: { ordemEmbarque: 'asc' },
      },
    },
    orderBy: { id: 'asc' },
  });
  res.json(rotas);
}

export async function criarRota(req: AuthRequest, res: Response): Promise<void> {
  const { vanId, nome, turno, kmEstimado } = req.body;
  const van = await prisma.van.findFirst({
    where: { id: Number(vanId), motoristaId: req.motoristaId! },
  });
  if (!van) {
    res.status(400).json({ error: 'Veículo inválido para este motorista.' });
    return;
  }

  const rota = await prisma.rota.create({
    data: {
      motoristaId: req.motoristaId!,
      vanId: van.id,
      nome,
      turno,
      kmEstimado: Number(kmEstimado || 0),
    },
    include: { van: true, alunos: true },
  });
  res.status(201).json(rota);
}

export async function atualizarRota(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.rota.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Rota não encontrada.' });
    return;
  }

  const { vanId, nome, turno, kmEstimado } = req.body;
  const atualizada = await prisma.rota.update({
    where: { id },
    data: {
      vanId: Number(vanId),
      nome,
      turno,
      kmEstimado: Number(kmEstimado || 0),
    },
  });
  res.json(atualizada);
}

export async function adicionarAlunoRota(req: AuthRequest, res: Response): Promise<void> {
  const rotaId = Number(req.params.id);
  const { alunoId, ordemEmbarque, horarioEmbarqueEstimado, enderecoEmbarque } = req.body;

  const rota = await prisma.rota.findFirst({
    where: { id: rotaId, motoristaId: req.motoristaId! },
    include: { van: true, alunos: true },
  });

  if (!rota) {
    res.status(404).json({ error: 'Rota não encontrada.' });
    return;
  }

  const jaNaRota = rota.alunos.some((a) => a.alunoId === Number(alunoId));
  if (!jaNaRota && rota.alunos.length >= rota.van.quantidadeLugares) {
    res.status(400).json({
      error: `Capacidade máxima do veículo atingida (${rota.van.quantidadeLugares} lugares).`,
    });
    return;
  }

  const item = await prisma.alunoRota.upsert({
    where: { alunoId_rotaId: { alunoId: Number(alunoId), rotaId } },
    update: {
      ordemEmbarque: Number(ordemEmbarque),
      horarioEmbarqueEstimado,
      enderecoEmbarque,
    },
    create: {
      alunoId: Number(alunoId),
      rotaId,
      ordemEmbarque: Number(ordemEmbarque),
      horarioEmbarqueEstimado,
      enderecoEmbarque,
    },
    include: { aluno: true },
  });

  res.status(201).json(item);
}

export async function removerAlunoRota(req: AuthRequest, res: Response): Promise<void> {
  const rotaId = Number(req.params.id);
  const alunoId = Number(req.params.alunoId);
  await prisma.alunoRota.delete({ where: { alunoId_rotaId: { alunoId, rotaId } } });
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
