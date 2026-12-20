import type { AppContext } from '../../context.js';
import type { Executor } from '../../infra/db/client.js';
import { conflict, notFound } from '../../shared/errors.js';
import { recordAudit } from '../audit/service.js';
import type { AccessClaims } from '../auth/service.js';
import * as repo from './repository.js';
import type { HolidayInput, HolidayUpdate } from './schemas.js';

/** Who changed the holiday list and from where, for the audit trail. */
export interface HolidayAuditMeta {
  readonly actor: AccessClaims;
  readonly ip: string;
}

/** One audited change: the action and the holiday before and after it. */
interface HolidayChange {
  readonly action: 'holiday.create' | 'holiday.update' | 'holiday.delete';
  readonly id: number;
  readonly before?: repo.HolidayValues;
  readonly after?: repo.HolidayValues;
}

/** A partial change to one holiday, at the instant it is made. */
interface HolidayEdit {
  readonly id: number;
  readonly changes: HolidayUpdate;
  readonly now: Date;
}

const saoPauloDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

const holidayNotFound = () => notFound('Feriado não encontrado.');

const dateTaken = (date: string) =>
  conflict('holiday-date-taken', 'Dia já cadastrado', `O dia ${date} já está na lista de feriados.`, {
    errors: [{ path: 'date', message: 'Este dia já está na lista.' }],
  });

function valuesOf(row: repo.HolidayValues): repo.HolidayValues {
  return { date: row.date, name: row.name };
}

function viewOf(row: repo.HolidayRow) {
  return { id: row.id, ...valuesOf(row) };
}

function auditHoliday(tx: Executor, meta: HolidayAuditMeta, change: HolidayChange): Promise<void> {
  return recordAudit(tx, {
    actorId: meta.actor.userId,
    action: change.action,
    resourceType: 'holiday',
    resourceId: change.id,
    before: change.before,
    after: change.after,
    ip: meta.ip,
  });
}

async function existing(db: Executor, id: number): Promise<repo.HolidayRow> {
  const holiday = await repo.findHoliday(db, id);
  if (!holiday) throw holidayNotFound();
  return holiday;
}

async function assertDateFree(db: Executor, date: string, exceptId?: number): Promise<void> {
  const taken = await repo.findHolidayByDate(db, date);
  if (taken && taken.id !== exceptId) throw dateTaken(date);
}

/** Holidays from today on in São Paulo, in calendar order: the past ones no longer close any visit day. */
export async function listUpcomingHolidays(ctx: AppContext) {
  return repo.listHolidaysFrom(ctx.db, saoPauloDay.format(ctx.clock.now()));
}

/** Dates the store is closed between two days, both included, as YYYY-MM-DD. */
export function closedDatesBetween(db: Executor, first: string, last: string): Promise<string[]> {
  return repo.holidayDatesBetween(db, first, last);
}

async function insertAuditedHoliday(tx: Executor, input: HolidayInput, meta: HolidayAuditMeta) {
  await assertDateFree(tx, input.date);
  const holiday = await repo.insertHoliday(tx, { date: input.date, name: input.name });
  await auditHoliday(tx, meta, { action: 'holiday.create', id: holiday.id, after: valuesOf(holiday) });
  return viewOf(holiday);
}

export function createHoliday(ctx: AppContext, input: HolidayInput, meta: HolidayAuditMeta) {
  return ctx.db.transaction((tx) => insertAuditedHoliday(tx, input, meta));
}

/** The holiday after a partial change: a field left out keeps its value, a name sent as null is removed. */
function changedValues(before: repo.HolidayValues, changes: HolidayUpdate): repo.HolidayValues {
  return {
    date: changes.date ?? before.date,
    name: changes.name === undefined ? before.name : changes.name,
  };
}

async function updateAuditedHoliday(tx: Executor, update: HolidayEdit, meta: HolidayAuditMeta) {
  const before = await existing(tx, update.id);
  const values = changedValues(before, update.changes);
  await assertDateFree(tx, values.date, update.id);
  const after = await repo.updateHoliday(tx, update.id, values, update.now);
  const change = {
    action: 'holiday.update',
    id: update.id,
    before: valuesOf(before),
    after: values,
  } as const;
  await auditHoliday(tx, meta, change);
  return viewOf(after);
}

export function updateHoliday(ctx: AppContext, id: number, changes: HolidayUpdate, meta: HolidayAuditMeta) {
  const update = { id, changes, now: ctx.clock.now() };
  return ctx.db.transaction((tx) => updateAuditedHoliday(tx, update, meta));
}

async function deleteAuditedHoliday(tx: Executor, id: number, meta: HolidayAuditMeta): Promise<void> {
  const holiday = await existing(tx, id);
  await repo.deleteHoliday(tx, id);
  await auditHoliday(tx, meta, { action: 'holiday.delete', id, before: valuesOf(holiday) });
}

export async function deleteHoliday(ctx: AppContext, id: number, meta: HolidayAuditMeta): Promise<void> {
  await ctx.db.transaction((tx) => deleteAuditedHoliday(tx, id, meta));
}
