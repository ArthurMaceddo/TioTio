import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { escolaSchema } from '../utils/validators';

export async function listarEscolas(req: AuthRequest, res: Response): Promise<void> {
  const escolas = await prisma.escola.findMany({
    where: { motoristaId: req.motoristaId! },
    include: { _count: { select: { alunos: true } } },
    orderBy: { nome: 'asc' },
  });
  res.json(escolas);
}

export async function criarEscola(req: AuthRequest, res: Response): Promise<void> {
  const parsed = escolaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const escola = await prisma.escola.create({
    data: { ...parsed.data, motoristaId: req.motoristaId! },
  });
  res.status(201).json(escola);
}

export async function atualizarEscola(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.escola.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Escola não encontrada.' });
    return;
  }
  const parsed = escolaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const atualizada = await prisma.escola.update({ where: { id }, data: parsed.data });
  res.json(atualizada);
}

export async function excluirEscola(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.escola.findFirst({
    where: { id, motoristaId: req.motoristaId! },
    include: { _count: { select: { alunos: true } } },
  });
  if (!existente) {
    res.status(404).json({ error: 'Escola não encontrada.' });
    return;
  }
  if (existente._count.alunos > 0) {
    res.status(400).json({
      error: `Não é possível excluir esta escola pois existem ${existente._count.alunos} aluno(s) vinculado(s) a ela. Transfira ou remova os alunos antes de excluir.`,
    });
    return;
  }
  await prisma.escola.delete({ where: { id } });
  res.status(204).send();
}
