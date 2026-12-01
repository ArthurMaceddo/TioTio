import { z } from 'zod';

export function limparDigitos(valor: string): string {
  return valor.replace(/\D/g, '');
}

interface DateParts {
  year: number;
  month: number;
  day: number;
}

function getTodayParts(refDate: Date = new Date()): DateParts {
  return {
    year: refDate.getFullYear(),
    month: refDate.getMonth() + 1,
    day: refDate.getDate(),
  };
}

function parseIsoDate(value: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }

  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

function compareDateParts(a: DateParts, b: DateParts): number {
  if (a.year !== b.year) return a.year < b.year ? -1 : 1;
  if (a.month !== b.month) return a.month < b.month ? -1 : 1;
  if (a.day !== b.day) return a.day < b.day ? -1 : 1;
  return 0;
}

function addYearsClamped({ year, month, day }: DateParts, years: number): DateParts {
  const targetYear = year + years;
  const maxDayInMonth = new Date(targetYear, month, 0).getDate();
  return {
    year: targetYear,
    month,
    day: Math.min(day, maxDayInMonth),
  };
}

function formatBrDate({ year, month, day }: DateParts): string {
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${String(year).padStart(4, '0')}`;
}

function calculateAge(birth: DateParts, today: DateParts): number {
  let age = today.year - birth.year;
  if (today.month < birth.month || (today.month === birth.month && today.day < birth.day)) {
    age--;
  }
  return age;
}

export const motoristaSchema = z
  .object({
    nome: z.string().min(3, 'Nome completo obrigatório'),
    cpf: z.string().transform(limparDigitos).refine((v) => v.length === 11, 'CPF deve ter 11 dígitos'),
    dataNascimento: z.string().min(1, 'Data de nascimento obrigatória'),
    telefone: z.string().min(10, 'Telefone inválido'),
    email: z.string().email('E-mail inválido'),
    senha: z.string().min(6, 'Senha deve ter no mínimo 6 caracteres'),
    cnhValidade: z.string().min(1, 'Validade da CNH obrigatória'),
  })
  .superRefine((data, ctx) => {
    const today = getTodayParts();
    const birth = parseIsoDate(data.dataNascimento);

    if (!birth) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dataNascimento'],
        message: 'Informe uma data de nascimento válida.',
      });
    } else if (compareDateParts(birth, today) > 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dataNascimento'],
        message: 'A data de nascimento não pode ser futura.',
      });
    } else {
      const minBirth = addYearsClamped(today, -120);
      const maxBirth = addYearsClamped(today, -18);

      if (compareDateParts(birth, minBirth) < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dataNascimento'],
          message: `Informe uma data de nascimento válida (a partir de ${formatBrDate(minBirth)}).`,
        });
      } else if (compareDateParts(birth, maxBirth) > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dataNascimento'],
          message: 'O motorista deve ter pelo menos 18 anos.',
        });
      }
    }

    const cnh = parseIsoDate(data.cnhValidade);
    if (!cnh) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cnhValidade'],
        message: 'Informe uma data de validade da CNH válida.',
      });
    } else if (compareDateParts(cnh, today) < 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cnhValidade'],
        message: 'A validade da CNH não pode ser anterior à data atual.',
      });
    } else if (birth) {
      const age = calculateAge(birth, today);
      const maxYears = age < 50 ? 10 : age <= 69 ? 5 : 3;
      const maxDate = addYearsClamped(today, maxYears);

      if (compareDateParts(cnh, maxDate) > 0) {
        const formattedMax = formatBrDate(maxDate);
        const msg =
          age < 50
            ? `Para motoristas com menos de 50 anos, a validade máxima da CNH é de 10 anos (até ${formattedMax}).`
            : age <= 69
              ? `Para motoristas de 50 a 69 anos, a validade máxima da CNH é de 5 anos (até ${formattedMax}).`
              : `Para motoristas com 70 anos ou mais, a validade máxima da CNH é de 3 anos (até ${formattedMax}).`;

        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['cnhValidade'],
          message: msg,
        });
      }
    }
  });

export const PLACA_REGEX = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

export const vanSchema = z
  .object({
    placa: z
      .string()
      .transform((v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').trim())
      .refine(
        (v) => PLACA_REGEX.test(v),
        'Placa inválida. Informe 7 caracteres no padrão Mercosul (ABC1D23) ou cinza (ABC1234).',
      ),
    marca: z.string().trim().min(2, 'Marca obrigatória'),
    modelo: z.string().trim().min(2, 'Modelo obrigatório'),
    ano: z.coerce.number().int().min(1980).max(2035),
    quantidadeLugares: z.coerce.number().int().min(1),
    valorFipe: z.coerce.number().min(0).optional().nullable(),
    kmAtual: z.coerce.number().int().min(0),
    dataUltimaTrocaOleo: z.string().optional().nullable(),
    kmUltimaTrocaOleo: z.coerce.number().int().min(0).optional().nullable(),
    kmProximaTrocaOleo: z.coerce.number().int().min(1),
    dataUltimaVistoria: z.string().optional().nullable(),
    dataProximaVistoria: z.string().optional().nullable(),
    valorVistoria: z.coerce.number().min(0).optional().nullable(),
    ipvaIsento: z.boolean().default(false),
    dataVencimentoIpva: z.string().optional().nullable(),
    valorIpva: z.coerce.number().min(0).optional().nullable(),
    situacaoIpva: z.string().min(2, 'Situação do IPVA obrigatória'),
    dataVencimentoLicenciamento: z.string().min(1, 'Vencimento do licenciamento obrigatório'),
    valorLicenciamento: z.coerce.number().min(0).optional().nullable(),
    situacaoLicenciamento: z.string().min(2, 'Situação do licenciamento obrigatória'),
  })
  .superRefine((data, ctx) => {
    if (data.kmUltimaTrocaOleo != null && data.kmUltimaTrocaOleo > data.kmAtual) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['kmUltimaTrocaOleo'],
        message: 'A quilometragem da última troca de óleo não pode ser maior que a quilometragem atual.',
      });
    }
    if (!data.ipvaIsento && (!data.dataVencimentoIpva || !data.dataVencimentoIpva.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dataVencimentoIpva'],
        message: 'Vencimento do IPVA obrigatório',
      });
    }
  });

export const escolaSchema = z.object({
  nome: z.string().min(2, 'Nome da escola obrigatório'),
  cep: z.string().min(8, 'CEP inválido'),
  logradouro: z.string().min(2, 'Logradouro obrigatório'),
  numero: z.string().min(1, 'Número obrigatório'),
  complemento: z.string().optional().nullable(),
  bairro: z.string().min(2, 'Bairro obrigatório'),
  cidade: z.string().min(2, 'Cidade obrigatória'),
  uf: z.string().length(2, 'UF deve ter 2 letras').transform((v) => v.toUpperCase()),
  horarioEntrada: z.string().min(4, 'Horário de entrada obrigatório'),
  horarioSaida: z.string().min(4, 'Horário de saída obrigatório'),
  turnosAtendidos: z.array(z.string()).default([]),
});

export const registerCompletoSchema = z.object({
  motorista: motoristaSchema,
  van: vanSchema,
  escolas: z.array(escolaSchema).min(1, 'Cadastre pelo menos uma escola'),
});
