import { Response } from 'express';
import { prisma } from '../config/db';
import { AuthRequest } from '../middlewares/auth.middleware';
import { sincronizarNotificacoes } from '../services/notificacao.service';
import { simularOcupacaoRota } from '../services/rotaOccupancy.service';

const MESES_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const TIPOS_OPERACIONAIS = new Set(['oleo', 'licenciamento', 'vistoria', 'km', 'cnh']);
const TIPOS_FINANCEIROS = new Set(['pagamento', 'contrato']);

export async function getDashboard(req: AuthRequest, res: Response): Promise<void> {
  try {
    const motoristaId = req.motoristaId!;
    await sincronizarNotificacoes(motoristaId);

    const [motorista, alunosAtivos, escolasCount, rotas, vans, notificacoes, contratos] = await Promise.all([
      prisma.motorista.findUnique({
        where: { id: motoristaId },
        select: { id: true, nome: true, cnhValidade: true },
      }),
      prisma.aluno.count({ where: { motoristaId, status: 'ativo' } }),
      prisma.escola.count({ where: { motoristaId } }),
      prisma.rota.findMany({
        where: { motoristaId },
        include: {
          van: { select: { id: true, modelo: true, placa: true, quantidadeLugares: true } },
          alunos: { select: { alunoId: true } },
          paradas: {
            include: {
              aluno: { select: { id: true, nome: true, escolaId: true } },
              escola: { select: { id: true, nome: true } },
            },
            orderBy: [{ ordem: 'asc' }, { id: 'asc' }],
          },
          _count: { select: { alunos: true } },
        },
        orderBy: { id: 'asc' },
      }),
      prisma.van.findMany({
        where: { motoristaId },
        include: { gastos: true },
        orderBy: { id: 'asc' },
      }),
      prisma.notificacao.findMany({
        where: { motoristaId, status: 'nao_lida' },
        orderBy: { dataCriacao: 'desc' },
      }),
      prisma.contrato.findMany({
        where: { motoristaId },
        include: {
          aluno: { select: { id: true, nome: true } },
          responsavel: { select: { id: true, nome: true } },
          pagamentos: { orderBy: { mesReferencia: 'asc' } },
        },
        orderBy: { dataCriacao: 'desc' },
      }),
    ]);

    const hoje = new Date();
    const mesAtual = hoje.getMonth();
    const anoAtual = hoje.getFullYear();
    const mesAtualRef = `${anoAtual}-${String(mesAtual + 1).padStart(2, '0')}`;

    const todosGastos = vans.flatMap((v) => v.gastos);
    const gastosMesAtual = todosGastos
      .filter((g) => {
        const d = new Date(g.data);
        return d.getUTCMonth() === mesAtual && d.getUTCFullYear() === anoAtual;
      })
      .reduce((acc, g) => acc + g.valor, 0);

    // Série dos últimos 6 meses para o gráfico SVG
    const seriesDespesas = [];
    for (let i = 5; i >= 0; i--) {
      const ref = new Date(anoAtual, mesAtual - i, 1);
      const m = ref.getMonth();
      const y = ref.getFullYear();
      const gastosMes = todosGastos.filter((g) => {
        const d = new Date(g.data);
        return d.getUTCMonth() === m && d.getUTCFullYear() === y;
      });
      const combustivel = gastosMes
        .filter((g) => g.tipo === 'combustivel')
        .reduce((acc, g) => acc + g.valor, 0);
      const manutencao = gastosMes
        .filter((g) => g.tipo === 'manutencao')
        .reduce((acc, g) => acc + g.valor, 0);

      seriesDespesas.push({
        mes: MESES_PT[m],
        ano: y,
        combustivel,
        manutencao,
        total: combustivel + manutencao,
        atual: i === 0,
      });
    }

    // Ocupação da frota (alunos únicos alocados vs. capacidade total das vans)
    const rotasSimuladas = rotas.map((r) => {
      const sim = simularOcupacaoRota(r.paradas, r.van.quantidadeLugares);
      const totalUnicos = sim.totalAlunosUnicos || r._count.alunos;
      return {
        id: r.id,
        nome: r.nome,
        turno: r.turno,
        sentido: r.sentido,
        alunosCount: totalUnicos,
        ocupacaoPico: r.paradas.length > 0 ? sim.ocupacaoPico : r._count.alunos,
        capacidadeVan: r.van.quantidadeLugares,
      };
    });

    const alunosAlocadosIds = new Set<number>([
      ...rotas.flatMap((r) => r.alunos.map((a) => a.alunoId)),
      ...rotas.flatMap((r) => r.paradas.filter((p) => p.alunoId).map((p) => p.alunoId!)),
    ]);
    const capacidadeTotalFrota = vans.reduce((acc, v) => acc + v.quantidadeLugares, 0);

    // Métricas financeiras do mês atual
    const contratosAtivos = contratos.filter((c) => c.status !== 'cancelado');
    const pagamentosContratosAtivos = contratosAtivos.flatMap((c) =>
      c.pagamentos.map((p) => ({
        ...p,
        aluno: c.aluno,
        responsavel: c.responsavel,
      })),
    );

    const receitaRecebidaMes = Number(
      contratos
        .flatMap((c) => c.pagamentos)
        .filter((p) => p.mesReferencia === mesAtualRef && p.status === 'pago')
        .reduce((acc, p) => acc + p.valor, 0)
        .toFixed(2),
    );

    const receitaPendenteMes = Number(
      pagamentosContratosAtivos
        .filter((p) => p.mesReferencia === mesAtualRef && (p.status === 'pendente' || p.status === 'atrasado'))
        .reduce((acc, p) => acc + p.valor, 0)
        .toFixed(2),
    );

    const gastosNoMesArredondado = Number(gastosMesAtual.toFixed(2));
    const saldoLiquidoMes = Number((receitaRecebidaMes - gastosNoMesArredondado).toFixed(2));

    const pagamentosPendentesRecentes = pagamentosContratosAtivos
      .filter((p) => p.status === 'pendente' || p.status === 'atrasado')
      .sort((a, b) => a.mesReferencia.localeCompare(b.mesReferencia))
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        contratoId: p.contratoId,
        mesReferencia: p.mesReferencia,
        valor: p.valor,
        status: p.status,
        aluno: p.aluno,
        responsavel: p.responsavel,
      }));

    const notificacoesOperacionais = notificacoes
      .filter((n) => TIPOS_OPERACIONAIS.has(n.tipo))
      .slice(0, 8);

    const notificacoesFinanceiras = notificacoes
      .filter((n) => TIPOS_FINANCEIROS.has(n.tipo))
      .slice(0, 8);

    res.json({
      motorista,
      kpis: {
        alunosTransportados: alunosAtivos,
        escolasAtendidas: escolasCount,
        rotasAtivas: rotas.length,
        gastosNoMes: gastosNoMesArredondado,
        alunosAlocadosFrota: alunosAlocadosIds.size,
        capacidadeTotalFrota,
      },
      financeiro: {
        receitaRecebidaMes,
        receitaPendenteMes,
        gastosNoMes: gastosNoMesArredondado,
        saldoLiquidoMes,
        contratosAtivosCount: contratosAtivos.length,
        pagamentosPendentesRecentes,
      },
      vans: vans.map(({ gastos, ...v }) => v),
      seriesDespesas,
      notificacoesNaoLidasCount: notificacoes.length,
      notificacoesRecentes: notificacoes.slice(0, 3),
      notificacoesOperacionais,
      notificacoesFinanceiras,
      rotasHoje: rotasSimuladas,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erro ao carregar dados do dashboard.' });
  }
}
