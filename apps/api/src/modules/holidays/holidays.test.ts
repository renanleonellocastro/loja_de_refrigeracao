import { readFileSync } from 'node:fs';
import { asc, eq, sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { auditLogs, holidays } from '../../infra/db/schema.js';
import { useTestApp } from '../../../test/harness.js';
import { closedDatesBetween } from './service.js';

// START is 2026-10-05 12:00 UTC (09:00 in São Paulo).
const NATIONAL_SEED_SQL = readFileSync(
  new URL('../../../drizzle/0008_holidays_national_seed.sql', import.meta.url),
  'utf8',
);

describe('holidays', () => {
  const t = useTestApp();

  async function createHoliday(headers: Record<string, string>, payload: Record<string, unknown>) {
    return t.app.inject({ method: 'POST', url: '/api/v1/holidays', headers, payload });
  }

  async function auditActions() {
    const rows = await t.db.select().from(auditLogs).orderBy(asc(auditLogs.id));
    return rows.map((row) => row.action);
  }

  it('seeds the national fixed holidays of the next two years once, as editable rows', async () => {
    await t.db.execute(sql.raw(NATIONAL_SEED_SQL));
    await t.db.execute(sql.raw(NATIONAL_SEED_SQL));
    const rows = await t.db.select().from(holidays).orderBy(asc(holidays.date));
    expect(rows).toHaveLength(19);
    expect(rows[0]).toMatchObject({ date: '2026-12-25', name: 'Natal' });
    expect(rows.at(-1)).toMatchObject({ date: '2028-12-25', name: 'Natal' });
    expect(rows.filter((row) => row.date.endsWith('-11-20'))).toHaveLength(2);
  });

  it('lists the holidays from today on to anyone, in calendar order', async () => {
    await t.db.insert(holidays).values([
      { date: '2026-11-02', name: 'Finados' },
      { date: '2026-10-04', name: 'Passado' },
      { date: '2026-10-05', name: null },
    ]);
    const response = await t.app.inject({ method: 'GET', url: '/api/v1/holidays' });
    expect(response.json()).toEqual([
      { id: 3, date: '2026-10-05', name: null },
      { id: 1, date: '2026-11-02', name: 'Finados' },
    ]);
    expect(await closedDatesBetween(t.db, '2026-10-01', '2026-10-31')).toEqual(['2026-10-04', '2026-10-05']);
  });

  it('lets a manager add, rename, move and remove holidays with an audit trail', async () => {
    const { headers } = await t.as('MANAGER');
    const created = await createHoliday(headers, { date: '2026-12-08', name: '  Imaculada Conceição ' });
    expect(created.statusCode).toBe(201);
    expect(created.headers.location).toBe('/api/v1/holidays/1');
    expect(created.json()).toEqual({ id: 1, date: '2026-12-08', name: 'Imaculada Conceição' });
    const url = '/api/v1/holidays/1';
    const moved = await t.app.inject({ method: 'PATCH', url, headers, payload: { date: '2026-12-09' } });
    expect(moved.json()).toEqual({ id: 1, date: '2026-12-09', name: 'Imaculada Conceição' });
    const unnamed = await t.app.inject({ method: 'PATCH', url, headers, payload: { name: null } });
    expect(unnamed.json()).toEqual({ id: 1, date: '2026-12-09', name: null });
    expect((await t.app.inject({ method: 'DELETE', url, headers })).statusCode).toBe(204);
    expect(await t.db.select().from(holidays)).toEqual([]);
    expect(await auditActions()).toEqual([
      'holiday.create',
      'holiday.update',
      'holiday.update',
      'holiday.delete',
    ]);
    const [deletion] = await t.db.select().from(auditLogs).where(eq(auditLogs.action, 'holiday.delete'));
    expect(deletion).toMatchObject({
      resourceType: 'holiday',
      resourceId: '1',
      before: { date: '2026-12-09' },
    });
  });

  it('keeps one holiday per day and refuses what does not exist or is malformed', async () => {
    const { headers } = await t.as('ADMIN');
    expect((await createHoliday(headers, { date: '2026-12-25', name: '' })).json().name).toBeNull();
    await createHoliday(headers, { date: '2026-12-31' });
    const repeated = await createHoliday(headers, { date: '2026-12-25' });
    expect(repeated.statusCode).toBe(409);
    expect(repeated.json().errors).toEqual([{ path: 'date', message: 'Este dia já está na lista.' }]);
    const url = '/api/v1/holidays/2';
    const clash = await t.app.inject({ method: 'PATCH', url, headers, payload: { date: '2026-12-25' } });
    expect(clash.json().type).toContain('holiday-date-taken');
    const same = await t.app.inject({ method: 'PATCH', url, headers, payload: { date: '2026-12-31' } });
    expect(same.statusCode).toBe(200);
    const missing = { headers, url: '/api/v1/holidays/99', payload: { name: 'Nada' } };
    expect((await t.app.inject({ method: 'PATCH', ...missing })).statusCode).toBe(404);
    expect((await t.app.inject({ method: 'DELETE', headers, url: missing.url })).statusCode).toBe(404);
    expect((await createHoliday(headers, { date: '25/12/2026' })).statusCode).toBe(422);
  });
});
