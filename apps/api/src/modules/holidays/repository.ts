import { and, asc, eq, gte, lte } from 'drizzle-orm';
import type { Executor } from '../../infra/db/client.js';
import { holidays } from '../../infra/db/schema.js';

export type HolidayRow = typeof holidays.$inferSelect;
export type HolidayValues = Pick<HolidayRow, 'date' | 'name'>;

const VIEW = { id: holidays.id, date: holidays.date, name: holidays.name };

/** Holidays on or after the day, in calendar order. */
export async function listHolidaysFrom(db: Executor, first: string) {
  return db.select(VIEW).from(holidays).where(gte(holidays.date, first)).orderBy(asc(holidays.date));
}

/** Dates of the holidays between two days, both included. */
export async function holidayDatesBetween(db: Executor, first: string, last: string): Promise<string[]> {
  const rows = await db
    .select({ date: holidays.date })
    .from(holidays)
    .where(and(gte(holidays.date, first), lte(holidays.date, last)));
  return rows.map((row) => row.date);
}

export async function findHoliday(db: Executor, id: number): Promise<HolidayRow | undefined> {
  const [row] = await db.select().from(holidays).where(eq(holidays.id, id)).limit(1);
  return row;
}

export async function findHolidayByDate(db: Executor, date: string): Promise<HolidayRow | undefined> {
  const [row] = await db.select().from(holidays).where(eq(holidays.date, date)).limit(1);
  return row;
}

export async function insertHoliday(db: Executor, values: HolidayValues): Promise<HolidayRow> {
  const [row] = await db.insert(holidays).values(values).returning();
  return row!;
}

export async function updateHoliday(db: Executor, id: number, values: HolidayValues, now: Date) {
  const [row] = await db
    .update(holidays)
    .set({ ...values, updatedAt: now })
    .where(eq(holidays.id, id))
    .returning();
  return row!;
}

export async function deleteHoliday(db: Executor, id: number): Promise<void> {
  await db.delete(holidays).where(eq(holidays.id, id));
}
