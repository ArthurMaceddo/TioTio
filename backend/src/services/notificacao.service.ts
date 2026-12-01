import { prisma } from '../config/db';

function diasAte(data: Date): number {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const alvo = new Date(data);
  alvo.setHours(0, 0, 0, 0);
  return Math.ceil((alvo.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
}

function formatarDataBR(data: Date): string {
  return new Date(data).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

export async function sincronizarNotificacoes(motoristaId: number): Promise<void> {
  const motorista = await prisma.motorista.findUnique({
    where: { id: motoristaId },
    include: {
      vans: true,
      contratos: {
        include: { aluno: true, pagamentos: true },
      },
    },
  });

  if (!motorista) return;

  const alertas: Array<{ chaveUnica: string; tipo: string; mensagem: string }> = [];

  // 1. CNH
  const diasCnh = diasAte(motorista.cnhValidade);
  if (diasCnh <= 30) {
    alertas.push({
      chaveUnica: `cnh-${motorista.id}-${motorista.cnhValidade.toISOString().slice(0, 10)}`,
      tipo: 'cnh',
      mensagem:
        diasCnh < 0
          ? `Sua CNH venceu em ${formatarDataBR(motorista.cnhValidade)}. Providencie a renovação.`
          : `Sua CNH vence em ${formatarDataBR(motorista.cnhValidade)} (${diasCnh} dias).`,
    });
  }

  // 2. Vans (Óleo, IPVA, Licenciamento, Vistoria, KM mensal)
  for (const van of motorista.vans) {
    const kmRestante = van.kmProximaTrocaOleo - van.kmAtual;
    if (kmRestante <= 1500) {
      alertas.push({
        chaveUnica: `oleo-${van.id}-${van.kmProximaTrocaOleo}`,
        tipo: 'oleo',
        mensagem:
          kmRestante <= 0
            ? `Troca de óleo atingida/ultrapassada no veículo ${van.modelo} (${van.placa}).`
            : `Troca de óleo se aproximando (${van.modelo}): restam ${kmRestante.toLocaleString('pt-BR')} km.`,
      });
    }

    if (!van.ipvaIsento && van.dataVencimentoIpva) {
      const diasIpva = diasAte(van.dataVencimentoIpva);
      if (diasIpva <= 30 && van.situacaoIpva.toLowerCase() !== 'quitado' && van.situacaoIpva.toLowerCase() !== 'isento') {
        alertas.push({
          chaveUnica: `ipva-${van.id}-${van.dataVencimentoIpva.toISOString().slice(0, 10)}`,
          tipo: 'ipva',
          mensagem: `IPVA do veículo ${van.placa} vence em ${formatarDataBR(van.dataVencimentoIpva)}.`,
        });
      }
    }

    const diasLic = diasAte(van.dataVencimentoLicenciamento);
    if (diasLic <= 30 && van.situacaoLicenciamento.toLowerCase() !== 'em dia') {
      alertas.push({
        chaveUnica: `lic-${van.id}-${van.dataVencimentoLicenciamento.toISOString().slice(0, 10)}`,
        tipo: 'licenciamento',
        mensagem: `Licenciamento do veículo ${van.placa} vence em ${formatarDataBR(van.dataVencimentoLicenciamento)}.`,
      });
    }

    if (van.dataProximaVistoria) {
      const diasVist = diasAte(van.dataProximaVistoria);
      if (diasVist <= 30) {
        alertas.push({
          chaveUnica: `vistoria-${van.id}-${van.dataProximaVistoria.toISOString().slice(0, 10)}`,
          tipo: 'vistoria',
          mensagem: `Vistoria do veículo ${van.placa} prevista para ${formatarDataBR(van.dataProximaVistoria)}.`,
        });
      }
    }

    const diasSemKm = Math.abs(diasAte(van.dataAtualizacaoKm));
    if (diasSemKm >= 30) {
      const mesAtual = new Date().toISOString().slice(0, 7);
      alertas.push({
        chaveUnica: `km-${van.id}-${mesAtual}`,
        tipo: 'km',
        mensagem: `Atualize a quilometragem do mês para ${van.modelo} (${van.placa}).`,
      });
    }
  }

  // 3. Contratos pendentes, vencimento semestral e Pagamentos pendentes/atrasados
  for (const contrato of motorista.contratos) {
    if (contrato.status === 'pendente' || contrato.status === 'enviado') {
      alertas.push({
        chaveUnica: `contrato-${contrato.id}-${contrato.status}`,
        tipo: 'contrato',
        mensagem: `Contrato de ${contrato.aluno.nome} está com status "${contrato.status}".`,
      });
    }

    if (contrato.status !== 'cancelado') {
      const diasFim = diasAte(contrato.dataFim);
      if (diasFim <= 30) {
        const semestreInfo = contrato.semestre ? ` (${contrato.semestre})` : '';
        alertas.push({
          chaveUnica: `contrato-vencimento-${contrato.id}-${contrato.dataFim.toISOString().slice(0, 10)}`,
          tipo: 'contrato',
          mensagem:
            diasFim < 0
              ? `Contrato semestral${semestreInfo} de ${contrato.aluno.nome} venceu em ${formatarDataBR(contrato.dataFim)}. Renove o contrato por mais 6 meses.`
              : diasFim === 0
                ? `Contrato semestral${semestreInfo} de ${contrato.aluno.nome} vence hoje (${formatarDataBR(contrato.dataFim)}). Renove o contrato por mais 6 meses.`
                : `Contrato semestral${semestreInfo} de ${contrato.aluno.nome} vence em ${formatarDataBR(contrato.dataFim)} (${diasFim} dias). Providencie a renovação.`,
        });
      }
    }

    for (const pag of contrato.pagamentos) {
      if (pag.status === 'pendente' || pag.status === 'atrasado') {
        alertas.push({
          chaveUnica: `pagamento-${pag.id}`,
          tipo: 'pagamento',
          mensagem: `Pagamento (${pag.mesReferencia}) de ${contrato.aluno.nome} está ${pag.status}.`,
        });
      }
    }
  }

  for (const alerta of alertas) {
    await prisma.notificacao.upsert({
      where: {
        motoristaId_chaveUnica: {
          motoristaId,
          chaveUnica: alerta.chaveUnica,
        },
      },
      update: {},
      create: {
        motoristaId,
        chaveUnica: alerta.chaveUnica,
        tipo: alerta.tipo,
        mensagem: alerta.mensagem,
      },
    });
  }
}
