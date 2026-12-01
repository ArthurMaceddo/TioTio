export interface Motorista {
  id: number;
  nome: string;
  cpf: string;
  email: string;
  telefone?: string;
  cnhValidade?: string;
}

export interface Van {
  id: number;
  placa: string;
  marca: string;
  modelo: string;
  ano: number;
  quantidadeLugares: number;
  valorFipe?: number | null;
  kmAtual: number;
  dataAtualizacaoKm: string;
  dataUltimaTrocaOleo?: string | null;
  kmUltimaTrocaOleo?: number | null;
  kmProximaTrocaOleo: number;
  dataUltimaVistoria?: string | null;
  dataProximaVistoria?: string | null;
  valorVistoria?: number | null;
  ipvaIsento?: boolean;
  dataVencimentoIpva?: string | null;
  valorIpva?: number | null;
  situacaoIpva: string;
  dataVencimentoLicenciamento: string;
  valorLicenciamento?: number | null;
  situacaoLicenciamento: string;
}

export interface Escola {
  id: number;
  nome: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento?: string | null;
  bairro: string;
  cidade: string;
  uf: string;
  horarioEntrada: string;
  horarioSaida: string;
  turnosAtendidos: string[];
  _count?: { alunos: number };
}

export interface Responsavel {
  id: number;
  nome: string;
  cpf: string;
  telefone: string;
  email?: string | null;
  endereco: string;
  alunos?: Array<{
    tipoResponsabilidade: string;
    aluno: { id: number; nome: string };
  }>;
}

export interface Aluno {
  id: number;
  nome: string;
  dataNascimento: string;
  endereco: string;
  escolaId: number;
  status: string;
  escola?: { id: number; nome: string };
  responsaveis?: Array<{
    responsavelId: number;
    tipoResponsabilidade: string;
    responsavel: Responsavel;
  }>;
}

export interface AlunoRota {
  alunoId: number;
  rotaId: number;
  ordemEmbarque: number;
  horarioEmbarqueEstimado: string;
  enderecoEmbarque: string;
  aluno: Aluno;
}

export type ParadaTipo =
  | 'embarque_aluno'
  | 'desembarque_escola'
  | 'embarque_escola'
  | 'desembarque_aluno';

export interface ParadaRota {
  id: number;
  rotaId: number;
  ordem: number;
  tipo: ParadaTipo | string;
  alunoId?: number | null;
  escolaId?: number | null;
  horarioEstimado: string;
  endereco: string;
  aluno?: Aluno | null;
  escola?: Escola | null;
  ocupacaoAposParada: number;
  alunosMovimentados: number;
}

export interface Rota {
  id: number;
  vanId: number;
  nome: string;
  turno: string;
  sentido: 'Ida' | 'Volta' | string;
  kmEstimado: number;
  van: Van;
  alunos: AlunoRota[];
  paradas: ParadaRota[];
  ocupacaoPico: number;
  totalAlunosUnicos: number;
}

export interface Pagamento {
  id: number;
  contratoId: number;
  mesReferencia: string;
  valor: number;
  status: 'pago' | 'pendente' | 'atrasado';
  dataPagamento?: string | null;
}

export interface Contrato {
  id: number;
  alunoId: number;
  responsavelId: number;
  rotaId?: number | null;
  semestre: string;
  dataInicio: string;
  dataFim: string;
  valorMensal: number;
  valorTotal: number;
  dataCriacao: string;
  status: 'pendente' | 'enviado' | 'assinado' | 'cancelado';
  linkAssinatura?: string | null;
  documentoUrl?: string | null;
  dataAssinatura?: string | null;
  aluno: { id: number; nome: string };
  responsavel: { id: number; nome: string; telefone: string };
  rota?: { id: number; nome: string } | null;
  pagamentos: Pagamento[];
}

export interface GastoVan {
  id: number;
  vanId: number;
  tipo: 'combustivel' | 'manutencao';
  valor: number;
  data: string;
  descricao: string;
  kmRegistrado: number;
  van: { id: number; modelo: string; placa: string };
}

export interface Notificacao {
  id: number;
  tipo: string;
  mensagem: string;
  dataCriacao: string;
  dataEnvio: string;
  status: 'nao_lida' | 'lida';
}

export interface PagamentoPendenteResumo {
  id: number;
  contratoId: number;
  mesReferencia: string;
  valor: number;
  status: 'pendente' | 'atrasado';
  aluno: { id: number; nome: string };
  responsavel: { id: number; nome: string };
}

export interface DashboardData {
  motorista: { id: number; nome: string; cnhValidade?: string };
  kpis: {
    alunosTransportados: number;
    escolasAtendidas: number;
    rotasAtivas: number;
    gastosNoMes: number;
    alunosAlocadosFrota: number;
    capacidadeTotalFrota: number;
  };
  financeiro: {
    receitaRecebidaMes: number;
    receitaPendenteMes: number;
    gastosNoMes: number;
    saldoLiquidoMes: number;
    contratosAtivosCount: number;
    pagamentosPendentesRecentes: PagamentoPendenteResumo[];
  };
  vans: Van[];
  seriesDespesas: Array<{
    mes: string;
    ano: number;
    combustivel: number;
    manutencao: number;
    total: number;
    atual: boolean;
  }>;
  notificacoesNaoLidasCount: number;
  notificacoesRecentes: Notificacao[];
  notificacoesOperacionais: Notificacao[];
  notificacoesFinanceiras: Notificacao[];
  rotasHoje: Array<{
    id: number;
    nome: string;
    turno: string;
    sentido?: string;
    alunosCount: number;
    ocupacaoPico?: number;
    capacidadeVan: number;
  }>;
}
