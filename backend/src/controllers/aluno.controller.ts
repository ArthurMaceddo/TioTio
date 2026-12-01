import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';

export async function listarAlunos(req: AuthRequest, res: Response): Promise<void> {
  const alunos = await prisma.aluno.findMany({
    where: { motoristaId: req.motoristaId! },
    include: {
      escola: { select: { id: true, nome: true } },
      responsaveis: {
        include: { responsavel: true },
      },
    },
    orderBy: { nome: 'asc' },
  });
  res.json(alunos);
}

export async function criarAluno(req: AuthRequest, res: Response): Promise<void> {
  const { nome, dataNascimento, endereco, escolaId, status } = req.body;
  if (!nome || !dataNascimento || !endereco || !escolaId) {
    res.status(400).json({ error: 'Preencha todos os campos obrigatórios do aluno.' });
    return;
  }

  const aluno = await prisma.aluno.create({
    data: {
      motoristaId: req.motoristaId!,
      escolaId: Number(escolaId),
      nome,
      dataNascimento: new Date(dataNascimento),
      endereco,
      status: status || 'ativo',
    },
    include: { escola: true, responsaveis: { include: { responsavel: true } } },
  });
  res.status(201).json(aluno);
}

export async function atualizarAluno(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.aluno.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Aluno não encontrado.' });
    return;
  }

  const { nome, dataNascimento, endereco, escolaId, status } = req.body;
  const atualizado = await prisma.aluno.update({
    where: { id },
    data: {
      nome,
      dataNascimento: new Date(dataNascimento),
      endereco,
      escolaId: Number(escolaId),
      status,
    },
    include: { escola: true, responsaveis: { include: { responsavel: true } } },
  });
  res.json(atualizado);
}

export async function vincularResponsavel(req: AuthRequest, res: Response): Promise<void> {
  const alunoId = Number(req.params.id);
  const { responsavelId, tipoResponsabilidade } = req.body;

  if (!responsavelId || !tipoResponsabilidade) {
    res.status(400).json({ error: 'Selecione o responsável e o tipo de responsabilidade.' });
    return;
  }

  const vinculo = await prisma.alunoResponsavel.upsert({
    where: {
      alunoId_responsavelId: {
        alunoId,
        responsavelId: Number(responsavelId),
      },
    },
    update: { tipoResponsabilidade },
    create: {
      alunoId,
      responsavelId: Number(responsavelId),
      tipoResponsabilidade,
    },
    include: { responsavel: true },
  });

  res.status(201).json(vinculo);
}

export async function desvincularResponsavel(req: AuthRequest, res: Response): Promise<void> {
  const alunoId = Number(req.params.id);
  const responsavelId = Number(req.params.responsavelId);
  await prisma.alunoResponsavel.delete({
    where: { alunoId_responsavelId: { alunoId, responsavelId } },
  });
  res.status(204).send();
}

export async function excluirAluno(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.aluno.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Aluno não encontrado.' });
    return;
  }
  await prisma.aluno.delete({ where: { id } });
  res.status(204).send();
}
