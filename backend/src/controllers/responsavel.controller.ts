import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { limparDigitos } from '../utils/validators';

export async function listarResponsaveis(req: AuthRequest, res: Response): Promise<void> {
  const responsaveis = await prisma.responsavelContratante.findMany({
    where: { motoristaId: req.motoristaId! },
    include: {
      alunos: { include: { aluno: { select: { id: true, nome: true } } } },
    },
    orderBy: { nome: 'asc' },
  });
  res.json(responsaveis);
}

export async function criarResponsavel(req: AuthRequest, res: Response): Promise<void> {
  const { nome, cpf, telefone, email, endereco } = req.body;
  const cpfLimpo = limparDigitos(String(cpf || ''));
  if (!nome?.trim() || cpfLimpo.length !== 11 || !telefone?.trim() || !endereco?.trim()) {
    res.status(400).json({ error: 'Preencha nome, CPF válido (11 dígitos), telefone e endereço do responsável.' });
    return;
  }

  const emailNormalizado = typeof email === 'string' && email.trim() ? email.trim() : null;

  const resp = await prisma.responsavelContratante.create({
    data: {
      motoristaId: req.motoristaId!,
      nome: nome.trim(),
      cpf: cpfLimpo,
      telefone: telefone.trim(),
      email: emailNormalizado,
      endereco: endereco.trim(),
    },
  });
  res.status(201).json(resp);
}

export async function atualizarResponsavel(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.responsavelContratante.findFirst({
    where: { id, motoristaId: req.motoristaId! },
  });
  if (!existente) {
    res.status(404).json({ error: 'Responsável não encontrado.' });
    return;
  }

  const { nome, cpf, telefone, email, endereco } = req.body;
  const cpfLimpo = limparDigitos(String(cpf ?? existente.cpf));
  const nomeFinal = typeof nome === 'string' ? nome.trim() : existente.nome;
  const telefoneFinal = typeof telefone === 'string' ? telefone.trim() : existente.telefone;
  const enderecoFinal = typeof endereco === 'string' ? endereco.trim() : existente.endereco;

  if (!nomeFinal || cpfLimpo.length !== 11 || !telefoneFinal || !enderecoFinal) {
    res.status(400).json({ error: 'Preencha nome, CPF válido (11 dígitos), telefone e endereço do responsável.' });
    return;
  }

  const emailNormalizado =
    email !== undefined
      ? typeof email === 'string' && email.trim()
        ? email.trim()
        : null
      : existente.email;

  const atualizado = await prisma.responsavelContratante.update({
    where: { id },
    data: {
      nome: nomeFinal,
      cpf: cpfLimpo,
      telefone: telefoneFinal,
      email: emailNormalizado,
      endereco: enderecoFinal,
    },
  });
  res.json(atualizado);
}

export async function excluirResponsavel(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.responsavelContratante.findFirst({
    where: { id, motoristaId: req.motoristaId! },
  });
  if (!existente) {
    res.status(404).json({ error: 'Responsável não encontrado.' });
    return;
  }

  const contratosVinculados = await prisma.contrato.findMany({
    where: { responsavelId: id, motoristaId: req.motoristaId! },
    select: { id: true, status: true },
  });

  const contratosAtivos = contratosVinculados.filter((c) => c.status !== 'cancelado');
  if (contratosAtivos.length > 0) {
    res.status(400).json({
      error: `Não é possível excluir "${existente.nome}" pois existem ${contratosAtivos.length} contrato(s) ativo(s) vinculado(s).`,
    });
    return;
  }

  if (contratosVinculados.length > 0) {
    res.status(400).json({
      error: `Não é possível excluir "${existente.nome}" pois existem ${contratosVinculados.length} contrato(s) vinculado(s). Exclua os contratos antes de remover o responsável.`,
    });
    return;
  }

  await prisma.responsavelContratante.delete({ where: { id } });
  res.status(204).send();
}
