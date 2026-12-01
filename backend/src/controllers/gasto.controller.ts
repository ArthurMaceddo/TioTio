import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';

export async function listarGastos(req: AuthRequest, res: Response): Promise<void> {
  const gastos = await prisma.gastoVan.findMany({
    where: { van: { motoristaId: req.motoristaId! } },
    include: { van: { select: { id: true, modelo: true, placa: true } } },
    orderBy: { data: 'desc' },
  });
  res.json(gastos);
}

export async function criarGasto(req: AuthRequest, res: Response): Promise<void> {
  const { vanId, tipo, valor, data, descricao, kmRegistrado } = req.body;
  const van = await prisma.van.findFirst({
    where: { id: Number(vanId), motoristaId: req.motoristaId! },
  });
  if (!van) {
    res.status(400).json({ error: 'Veículo inválido.' });
    return;
  }

  const gasto = await prisma.gastoVan.create({
    data: {
      vanId: van.id,
      tipo,
      valor: Number(valor),
      data: new Date(data),
      descricao: descricao || '',
      kmRegistrado: Number(kmRegistrado || van.kmAtual),
    },
    include: { van: { select: { id: true, modelo: true, placa: true } } },
  });

  if (Number(kmRegistrado) > van.kmAtual) {
    await prisma.van.update({
      where: { id: van.id },
      data: { kmAtual: Number(kmRegistrado), dataAtualizacaoKm: new Date() },
    });
  }

  res.status(201).json(gasto);
}

export async function excluirGasto(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.gastoVan.findFirst({
    where: { id, van: { motoristaId: req.motoristaId! } },
  });
  if (!existente) {
    res.status(404).json({ error: 'Gasto não encontrado.' });
    return;
  }
  await prisma.gastoVan.delete({ where: { id } });
  res.status(204).send();
}
