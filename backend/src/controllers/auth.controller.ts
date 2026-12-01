import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db';
import { registerCompletoSchema, limparDigitos } from '../utils/validators';
import { AuthRequest } from '../middlewares/auth.middleware';

function gerarToken(motoristaId: number): string {
  const secret = process.env.JWT_SECRET || 'tiotio_dev_secret';
  return jwt.sign({ motoristaId }, secret, { expiresIn: '7d' });
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const parsed = registerCompletoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0].message, details: parsed.error.issues });
      return;
    }

    const { motorista, van, escolas } = parsed.data;

    const existente = await prisma.motorista.findFirst({
      where: { OR: [{ cpf: motorista.cpf }, { email: motorista.email }] },
    });
    if (existente) {
      res.status(409).json({ error: 'CPF ou e-mail já cadastrado no sistema.' });
      return;
    }

    const placaExistente = await prisma.van.findUnique({ where: { placa: van.placa } });
    if (placaExistente) {
      res.status(409).json({ error: 'Placa de veículo já cadastrada.' });
      return;
    }

    const senhaHash = await bcrypt.hash(motorista.senha, 10);

    const novoMotorista = await prisma.$transaction(async (tx) => {
      const criado = await tx.motorista.create({
        data: {
          nome: motorista.nome,
          cpf: motorista.cpf,
          dataNascimento: new Date(motorista.dataNascimento),
          telefone: motorista.telefone,
          email: motorista.email,
          senhaHash,
          cnhValidade: new Date(motorista.cnhValidade),
        },
      });

      await tx.van.create({
        data: {
          motoristaId: criado.id,
          placa: van.placa,
          marca: van.marca,
          modelo: van.modelo,
          ano: van.ano,
          quantidadeLugares: van.quantidadeLugares,
          valorFipe: van.valorFipe ?? null,
          kmAtual: van.kmAtual,
          dataUltimaTrocaOleo: van.dataUltimaTrocaOleo ? new Date(van.dataUltimaTrocaOleo) : null,
          kmUltimaTrocaOleo: van.kmUltimaTrocaOleo ?? null,
          kmProximaTrocaOleo: van.kmProximaTrocaOleo,
          dataUltimaVistoria: van.dataUltimaVistoria ? new Date(van.dataUltimaVistoria) : null,
          dataProximaVistoria: van.dataProximaVistoria ? new Date(van.dataProximaVistoria) : null,
          valorVistoria: van.valorVistoria ?? null,
          ipvaIsento: Boolean(van.ipvaIsento),
          dataVencimentoIpva: van.ipvaIsento || !van.dataVencimentoIpva ? null : new Date(van.dataVencimentoIpva),
          valorIpva: van.ipvaIsento ? 0 : (van.valorIpva ?? null),
          situacaoIpva: van.ipvaIsento ? 'Isento' : van.situacaoIpva,
          dataVencimentoLicenciamento: new Date(van.dataVencimentoLicenciamento),
          valorLicenciamento: van.valorLicenciamento ?? null,
          situacaoLicenciamento: van.situacaoLicenciamento,
        },
      });

      await tx.escola.createMany({
        data: escolas.map((esc) => ({
          motoristaId: criado.id,
          nome: esc.nome,
          cep: esc.cep,
          logradouro: esc.logradouro,
          numero: esc.numero,
          complemento: esc.complemento || null,
          bairro: esc.bairro,
          cidade: esc.cidade,
          uf: esc.uf,
          horarioEntrada: esc.horarioEntrada,
          horarioSaida: esc.horarioSaida,
          turnosAtendidos: esc.turnosAtendidos,
        })),
      });

      return criado;
    });

    const token = gerarToken(novoMotorista.id);
    res.status(201).json({
      token,
      motorista: {
        id: novoMotorista.id,
        nome: novoMotorista.nome,
        cpf: novoMotorista.cpf,
        email: novoMotorista.email,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro interno ao concluir cadastro.' });
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const cpf = limparDigitos(String(req.body.cpf || ''));
    const senha = String(req.body.senha || '');

    if (cpf.length !== 11 || !senha) {
      res.status(400).json({ error: 'Informe um CPF válido e sua senha.' });
      return;
    }

    const motorista = await prisma.motorista.findUnique({ where: { cpf } });
    if (!motorista) {
      res.status(401).json({ error: 'CPF ou senha inválidos.' });
      return;
    }

    const senhaValida = await bcrypt.compare(senha, motorista.senhaHash);
    if (!senhaValida) {
      res.status(401).json({ error: 'CPF ou senha inválidos.' });
      return;
    }

    const token = gerarToken(motorista.id);
    res.json({
      token,
      motorista: {
        id: motorista.id,
        nome: motorista.nome,
        cpf: motorista.cpf,
        email: motorista.email,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao realizar login.' });
  }
}

export async function me(req: AuthRequest, res: Response): Promise<void> {
  const motorista = await prisma.motorista.findUnique({
    where: { id: req.motoristaId },
    select: {
      id: true,
      nome: true,
      cpf: true,
      dataNascimento: true,
      telefone: true,
      email: true,
      cnhValidade: true,
    },
  });
  res.json(motorista);
}
