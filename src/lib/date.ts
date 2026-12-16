import { format, isValid, parse } from 'date-fns';

/** Wire format for date-only values (filters, query params). */
export const DATE_VALUE_FORMAT = 'yyyy-MM-dd';

/**
 * Parses yyyy-MM-dd as a local date: new Date('2026-11-29') is UTC midnight, which is a day
 * early west of Greenwich.
 */
export function parseDateValue(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  const date = parse(value, DATE_VALUE_FORMAT, new Date());
  return isValid(date) ? date : undefined;
}

export function formatDateValue(date: Date): string {
  return format(date, DATE_VALUE_FORMAT);
}

/**
 * Parses free text typed into a date field against `formats`, first match wins. Day-first and
 * month-first numeric forms (01/02/2026) are deliberately not accepted: they are ambiguous.
 * A four-digit year is required so a half-typed "2" is never read as the year 0002.
 */
export function parseTypedDate(text: string, formats: readonly string[]): Date | undefined {
  const input = text.trim().replace(/\s+/g, ' ');
  if (!/\d{4}/.test(input)) return undefined;
  const reference = new Date();
  for (const pattern of formats) {
    const date = parse(input, pattern, reference);
    if (isValid(date) && date.getFullYear() >= 1000) return date;
  }
  return undefined;
}
