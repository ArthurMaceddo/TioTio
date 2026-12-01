import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { vanSchema } from '../utils/validators';

export async function listarVans(req: AuthRequest, res: Response): Promise<void> {
  const vans = await prisma.van.findMany({
    where: { motoristaId: req.motoristaId! },
    orderBy: { id: 'asc' },
  });
  res.json(vans);
}

export async function criarVan(req: AuthRequest, res: Response): Promise<void> {
  const parsed = vanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const d = parsed.data;
  const van = await prisma.van.create({
    data: {
      motoristaId: req.motoristaId!,
      placa: d.placa,
      marca: d.marca,
      modelo: d.modelo,
      ano: d.ano,
      quantidadeLugares: d.quantidadeLugares,
      valorFipe: d.valorFipe ?? null,
      kmAtual: d.kmAtual,
      dataUltimaTrocaOleo: d.dataUltimaTrocaOleo ? new Date(d.dataUltimaTrocaOleo) : null,
      kmUltimaTrocaOleo: d.kmUltimaTrocaOleo ?? null,
      kmProximaTrocaOleo: d.kmProximaTrocaOleo,
      dataUltimaVistoria: d.dataUltimaVistoria ? new Date(d.dataUltimaVistoria) : null,
      dataProximaVistoria: d.dataProximaVistoria ? new Date(d.dataProximaVistoria) : null,
      valorVistoria: d.valorVistoria ?? null,
      ipvaIsento: Boolean(d.ipvaIsento),
      dataVencimentoIpva: d.ipvaIsento || !d.dataVencimentoIpva ? null : new Date(d.dataVencimentoIpva),
      valorIpva: d.ipvaIsento ? 0 : (d.valorIpva ?? null),
      situacaoIpva: d.ipvaIsento ? 'Isento' : d.situacaoIpva,
      dataVencimentoLicenciamento: new Date(d.dataVencimentoLicenciamento),
      valorLicenciamento: d.valorLicenciamento ?? null,
      situacaoLicenciamento: d.situacaoLicenciamento,
    },
  });
  res.status(201).json(van);
}

export async function atualizarVan(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.van.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Veículo não encontrado.' });
    return;
  }

  const parsed = vanSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const d = parsed.data;
  const atualizada = await prisma.van.update({
    where: { id },
    data: {
      placa: d.placa,
      marca: d.marca,
      modelo: d.modelo,
      ano: d.ano,
      quantidadeLugares: d.quantidadeLugares,
      valorFipe: d.valorFipe ?? null,
      kmAtual: d.kmAtual,
      dataAtualizacaoKm: d.kmAtual !== existente.kmAtual ? new Date() : existente.dataAtualizacaoKm,
      dataUltimaTrocaOleo: d.dataUltimaTrocaOleo ? new Date(d.dataUltimaTrocaOleo) : null,
      kmUltimaTrocaOleo: d.kmUltimaTrocaOleo ?? null,
      kmProximaTrocaOleo: d.kmProximaTrocaOleo,
      dataUltimaVistoria: d.dataUltimaVistoria ? new Date(d.dataUltimaVistoria) : null,
      dataProximaVistoria: d.dataProximaVistoria ? new Date(d.dataProximaVistoria) : null,
      valorVistoria: d.valorVistoria ?? null,
      ipvaIsento: Boolean(d.ipvaIsento),
      dataVencimentoIpva: d.ipvaIsento || !d.dataVencimentoIpva ? null : new Date(d.dataVencimentoIpva),
      valorIpva: d.ipvaIsento ? 0 : (d.valorIpva ?? null),
      situacaoIpva: d.ipvaIsento ? 'Isento' : d.situacaoIpva,
      dataVencimentoLicenciamento: new Date(d.dataVencimentoLicenciamento),
      valorLicenciamento: d.valorLicenciamento ?? null,
      situacaoLicenciamento: d.situacaoLicenciamento,
    },
  });
  res.json(atualizada);
}

export async function atualizarKmVan(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const kmAtual = Number(req.body.kmAtual);
  const existente = await prisma.van.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente || Number.isNaN(kmAtual) || kmAtual < existente.kmAtual) {
    res.status(400).json({ error: 'Quilometragem inválida ou menor que a atual.' });
    return;
  }

  const van = await prisma.van.update({
    where: { id },
    data: { kmAtual, dataAtualizacaoKm: new Date() },
  });
  res.json(van);
}

export async function excluirVan(req: AuthRequest, res: Response): Promise<void> {
  const id = Number(req.params.id);
  const existente = await prisma.van.findFirst({ where: { id, motoristaId: req.motoristaId! } });
  if (!existente) {
    res.status(404).json({ error: 'Veículo não encontrado.' });
    return;
  }
  await prisma.van.delete({ where: { id } });
  res.status(204).send();
}
