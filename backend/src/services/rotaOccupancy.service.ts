export interface ParadaSimulacaoInput {
  id?: number;
  ordem: number;
  tipo: string;
  alunoId?: number | null;
  escolaId?: number | null;
  aluno?: { id: number; nome: string; escolaId: number } | null;
  escola?: { id: number; nome: string } | null;
}

export interface ParadaSimulacaoResultado {
  ocupacaoAposParada: number;
  alunosMovimentados: number;
}

export interface RotaSimulacaoResumo {
  ocupacaoPico: number;
  totalAlunosUnicos: number;
  porParada: ParadaSimulacaoResultado[];
  paradaExcedida?: {
    ordem: number;
    descricao: string;
    ocupacao: number;
  };
}

export function formatarEnderecoEscola(escola: {
  logradouro: string;
  numero: string;
  complemento?: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  cep: string;
}): string {
  const parts: string[] = [];
  parts.push(`${escola.logradouro}, ${escola.numero}`);
  if (escola.complemento) parts.push(escola.complemento);
  parts.push(`${escola.bairro}, ${escola.cidade}/${escola.uf}`);
  if (escola.cep) parts.push(`CEP ${escola.cep}`);
  return parts.join(' — ');
}

export function simularOcupacaoRota<T extends ParadaSimulacaoInput>(
  paradasOrdenadas: T[],
  capacidadeVan: number,
): RotaSimulacaoResumo {
  const sorted = [...paradasOrdenadas].sort((a, b) => a.ordem - b.ordem || (a.id ?? 0) - (b.id ?? 0));
  const onboard = new Map<number, number>();
  const uniqueAlunos = new Set<number>();
  const porParada: ParadaSimulacaoResultado[] = [];

  let ocupacaoPico = 0;
  let paradaExcedida: RotaSimulacaoResumo['paradaExcedida'];

  for (let i = 0; i < sorted.length; i++) {
    const stop = sorted[i];
    if (stop.alunoId) {
      uniqueAlunos.add(stop.alunoId);
    }

    let moved = 0;

    if (stop.tipo === 'embarque_aluno') {
      if (stop.alunoId && !onboard.has(stop.alunoId)) {
        onboard.set(stop.alunoId, stop.aluno?.escolaId ?? 0);
        moved = 1;
      }
    } else if (stop.tipo === 'desembarque_escola') {
      if (stop.escolaId) {
        for (const [alunoId, escolaId] of Array.from(onboard.entries())) {
          if (escolaId === stop.escolaId) {
            onboard.delete(alunoId);
            moved++;
          }
        }
      }
    } else if (stop.tipo === 'embarque_escola') {
      if (stop.escolaId) {
        for (let j = i + 1; j < sorted.length; j++) {
          const next = sorted[j];
          if (next.tipo === 'embarque_escola' && next.escolaId === stop.escolaId) {
            break;
          }
          if (
            next.tipo === 'desembarque_aluno' &&
            next.alunoId &&
            next.aluno?.escolaId === stop.escolaId &&
            !onboard.has(next.alunoId)
          ) {
            onboard.set(next.alunoId, stop.escolaId);
            moved++;
          }
        }
      }
    } else if (stop.tipo === 'desembarque_aluno') {
      if (stop.alunoId && onboard.has(stop.alunoId)) {
        onboard.delete(stop.alunoId);
        moved = 1;
      }
    }

    const ocupacao = onboard.size;
    if (ocupacao > ocupacaoPico) {
      ocupacaoPico = ocupacao;
    }

    if (ocupacao > capacidadeVan && !paradaExcedida) {
      const descricao =
        stop.aluno?.nome ||
        (stop.escola ? `Escola ${stop.escola.nome}` : `Parada #${stop.ordem}`);
      paradaExcedida = {
        ordem: stop.ordem,
        descricao,
        ocupacao,
      };
    }

    porParada.push({
      ocupacaoAposParada: ocupacao,
      alunosMovimentados: moved,
    });
  }

  return {
    ocupacaoPico,
    totalAlunosUnicos: uniqueAlunos.size,
    porParada,
    paradaExcedida,
  };
}
