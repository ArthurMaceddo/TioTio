import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { sincronizarNotificacoes } from '../services/notificacao.service';

export async function listarNotificacoes(req: AuthRequest, res: Response): Promise<void> {
  const motoristaId = req.motoristaId!;
  await sincronizarNotificacoes(motoristaId);
  const notificacoes = await prisma.notificacao.findMany({
    where: { motoristaId },
    orderBy: [{ status: 'desc' }, { dataCriacao: 'desc' }],
  });
  res.json(notificacoes);
}

export async function marcarComoLida(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  await prisma.notificacao.updateMany({
    where: { id, motoristaId: req.motoristaId! },
    data: { status: 'lida' },
  });
  res.json({ ok: true });
}

export async function marcarTodasComoLidas(req: AuthRequest, res: Response): Promise<void> {
  await prisma.notificacao.updateMany({
    where: { motoristaId: req.motoristaId!, status: 'nao_lida' },
    data: { status: 'lida' },
  });
  res.json({ ok: true });
}
