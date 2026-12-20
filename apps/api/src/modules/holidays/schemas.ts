import { z } from 'zod';
import { trimmedText } from '../../shared/schemas.js';

const NAME_MAX_LENGTH = 80;

export const holidaySchema = z
  .object({
    id: z.number().int(),
    date: z.string().describe('Dia em que a loja fecha, AAAA-MM-DD'),
    name: z.string().nullable().describe('Nome do feriado, como Natal'),
  })
  .meta({ id: 'Holiday' });

/** An optional name; a blank one is kept as no name. */
const holidayName = trimmedText(NAME_MAX_LENGTH, 'Use até 80 letras.')
  .transform((name) => name || null)
  .nullable();

const holidayDate = z.iso.date({ error: 'Data inválida.' });

export const holidayInputSchema = z.object({
  date: holidayDate,
  name: holidayName.default(null),
});

export type HolidayInput = z.infer<typeof holidayInputSchema>;

export const holidayUpdateSchema = z.object({
  date: holidayDate.optional(),
  name: holidayName.optional(),
});

export type HolidayUpdate = z.infer<typeof holidayUpdateSchema>;
