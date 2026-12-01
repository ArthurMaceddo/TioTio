export interface DateParts {
  year: number;
  month: number;
  day: number;
}

export function getTodayParts(refDate: Date = new Date()): DateParts {
  return {
    year: refDate.getFullYear(),
    month: refDate.getMonth() + 1,
    day: refDate.getDate(),
  };
}

export function parseIsoDate(value: string): DateParts | null {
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

export function formatIsoDate({ year, month, day }: DateParts): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatBrDate({ year, month, day }: DateParts): string {
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${String(year).padStart(4, '0')}`;
}

export function compareDateParts(a: DateParts, b: DateParts): number {
  if (a.year !== b.year) return a.year < b.year ? -1 : 1;
  if (a.month !== b.month) return a.month < b.month ? -1 : 1;
  if (a.day !== b.day) return a.day < b.day ? -1 : 1;
  return 0;
}

export function addYearsClamped({ year, month, day }: DateParts, years: number): DateParts {
  const targetYear = year + years;
  const maxDayInMonth = new Date(targetYear, month, 0).getDate();
  return {
    year: targetYear,
    month,
    day: Math.min(day, maxDayInMonth),
  };
}

export function calculateAge(birth: DateParts, today: DateParts = getTodayParts()): number {
  let age = today.year - birth.year;
  if (today.month < birth.month || (today.month === birth.month && today.day < birth.day)) {
    age--;
  }
  return age;
}

export function getCnhMaxYearsForAge(age: number): 10 | 5 | 3 {
  if (age < 50) return 10;
  if (age <= 69) return 5;
  return 3;
}

export function getBirthDateBounds(today: DateParts = getTodayParts()): { min: string; max: string } {
  return {
    min: formatIsoDate(addYearsClamped(today, -120)),
    max: formatIsoDate(addYearsClamped(today, -18)),
  };
}

export function getCnhValidityBounds(
  birthIso: string,
  today: DateParts = getTodayParts(),
): { min: string; max: string; maxYears: 10 | 5 | 3 } {
  const birth = parseIsoDate(birthIso);
  const maxYears = birth && compareDateParts(birth, today) <= 0
    ? getCnhMaxYearsForAge(calculateAge(birth, today))
    : 10;

  return {
    min: formatIsoDate(today),
    max: formatIsoDate(addYearsClamped(today, maxYears)),
    maxYears,
  };
}

export function validateDriverBirthDate(value: string, today: DateParts = getTodayParts()): string | null {
  const birth = parseIsoDate(value);
  if (!birth) {
    return 'Informe uma data de nascimento válida.';
  }

  if (compareDateParts(birth, today) > 0) {
    return 'A data de nascimento não pode ser futura.';
  }

  const minBirth = addYearsClamped(today, -120);
  if (compareDateParts(birth, minBirth) < 0) {
    return `Informe uma data de nascimento válida (a partir de ${formatBrDate(minBirth)}).`;
  }

  const maxBirth = addYearsClamped(today, -18);
  if (compareDateParts(birth, maxBirth) > 0) {
    return 'O motorista deve ter pelo menos 18 anos.';
  }

  return null;
}

export function validateCnhValidityDate(
  value: string,
  birthIso: string,
  today: DateParts = getTodayParts(),
): string | null {
  const cnh = parseIsoDate(value);
  if (!cnh) {
    return 'Informe uma data de validade da CNH válida.';
  }

  if (compareDateParts(cnh, today) < 0) {
    return 'A validade da CNH não pode ser anterior à data atual.';
  }

  const birth = parseIsoDate(birthIso);
  if (!birth) {
    return 'Informe uma data de nascimento válida antes de validar a CNH.';
  }

  const age = calculateAge(birth, today);
  const maxYears = getCnhMaxYearsForAge(age);
  const maxDate = addYearsClamped(today, maxYears);

  if (compareDateParts(cnh, maxDate) > 0) {
    const formattedMax = formatBrDate(maxDate);
    if (age < 50) {
      return `Para motoristas com menos de 50 anos, a validade máxima da CNH é de 10 anos (até ${formattedMax}).`;
    }
    if (age <= 69) {
      return `Para motoristas de 50 a 69 anos, a validade máxima da CNH é de 5 anos (até ${formattedMax}).`;
    }
    return `Para motoristas com 70 anos ou mais, a validade máxima da CNH é de 3 anos (até ${formattedMax}).`;
  }

  return null;
}
