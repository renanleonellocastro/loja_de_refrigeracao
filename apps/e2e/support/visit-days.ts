// Calendar days for the visit windows the tests send straight to the API, which refuses the holiday list.

const DAY_MS = 86_400_000;
const saoPauloDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** Month and day of the national fixed holidays the migrations seed (apps/api/drizzle/0008). */
const SEEDED_HOLIDAYS = new Set([
  '01-01',
  '04-21',
  '05-01',
  '09-07',
  '10-12',
  '11-02',
  '11-15',
  '11-20',
  '12-25',
]);

/** YYYY-MM-DD in São Paulo, `days` from today. */
export function dayFromToday(days: number): string {
  return saoPauloDay.format(new Date(Date.now() + days * DAY_MS));
}

export function isSeededHoliday(day: string): boolean {
  return SEEDED_HOLIDAYS.has(day.slice(5));
}

/** The first day from `days` ahead that is not a seeded holiday, so the API accepts it as a visit window. */
export function visitDayFromToday(days: number): string {
  let offset = days;
  while (isSeededHoliday(dayFromToday(offset))) offset += 1;
  return dayFromToday(offset);
}
