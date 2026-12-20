import type { ApiSchemas } from '@rc/contracts';
import type { FieldErrors } from './api-error';
import { formatDay } from './service-requests';

export type Holiday = ApiSchemas['Holiday'];

/** Fields of the holiday dialog in Configurações. */
export interface HolidayForm extends Record<string, unknown> {
  date: string;
  name: string;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const HOLIDAY_NAME_MAX_LENGTH = 80;

export function holidayFormFrom(holiday: Holiday | null): HolidayForm {
  return { date: holiday?.date ?? '', name: holiday?.name ?? '' };
}

export function validateHolidayForm(values: HolidayForm): FieldErrors {
  if (!ISO_DAY.test(values.date)) return { date: 'Escolha o dia em que a loja fecha.' };
  return values.name.trim().length > HOLIDAY_NAME_MAX_LENGTH ? { name: 'Use até 80 letras no nome.' } : {};
}

/** Body of POST /holidays and PATCH /holidays/{id}; a blank name is sent as no name. */
export function holidayFormToApi(values: HolidayForm) {
  return { date: values.date, name: values.name.trim() || null };
}

/** "Natal" or, for a holiday without a name, "Loja fechada". */
export function holidayTitle(holiday: Holiday): string {
  return holiday.name ?? 'Loja fechada';
}

/** The day of a holiday as "sexta-feira, 25/12/2026". */
export function holidayDay(holiday: Holiday): string {
  return formatDay(holiday.date);
}
