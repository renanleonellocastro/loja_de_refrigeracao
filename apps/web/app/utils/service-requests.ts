import type { ApiSchemas } from '@rc/contracts';
import { addressFieldPaths } from './address';
import { formatDateTime } from './masks';
import { statusMeta, type ServiceRequestStatus } from './status';
import type { FormStep, TimelineEvent } from './types';

export type ServiceType = ApiSchemas['ServiceType'];
export type ServiceRequest = ApiSchemas['ServiceRequest'];
export type ServiceRequestListItem = ApiSchemas['ServiceRequestListItem'];
export type ServiceRequestFacets = ApiSchemas['ServiceRequestFacets'];
export type RequestMessage = ApiSchemas['Message'];
export type VisitPeriod = 'MORNING' | 'AFTERNOON';
export interface VisitWindow {
  day: string;
  period: VisitPeriod;
}

/** Limits of the API (apps/api services module): windows from tomorrow up to 60 days ahead, 10 at most. */
export const MAX_WINDOW_DAYS_AHEAD = 60;
export const MAX_WINDOWS = 10;
export const MAX_REQUEST_PHOTOS = 6;
export const REQUESTS_PAGE_SIZE = 20;

/** Requests the store still has to act on or finish: the default view of the queue ("Abertas"). */
export const OPEN_REQUEST_STATUSES: ReadonlyArray<ServiceRequest['status']> = [
  'REQUESTED',
  'AWAITING_CUSTOMER',
  'APPROVED',
  'SCHEDULED',
  'AWAITING_COMPLETION_APPROVAL',
];

/** How many requests of the facets are open, or undefined while the counts are unknown. */
export function openRequestCount(facets: ServiceRequestFacets | null): number | undefined {
  if (!facets) return undefined;
  const open = facets.statuses.filter((item) => OPEN_REQUEST_STATUSES.includes(item.status));
  return open.reduce((sum, item) => sum + item.count, 0);
}

export const PERIOD_LABELS: Record<VisitPeriod, string> = {
  MORNING: 'Manhã, das 8h às 12h',
  AFTERNOON: 'Tarde, das 13h às 18h',
};

/** First step when the store fills a form on behalf of a customer (visit or quote). */
export const CUSTOMER_STEP: FormStep = { key: 'cliente', label: 'Cliente', fields: ['customerId'] };

/**
 * Steps of /agendar: tapping a service moves on, the appliance and the problem share one step and the address
 * on file goes straight to the review, where "Trocar endereço" opens the fields.
 */
export const VISIT_REQUEST_STEPS: readonly FormStep[] = [
  { key: 'servico', label: 'Serviço', fields: ['serviceTypeId'] },
  { key: 'detalhes', label: 'Detalhes', fields: ['productKind', 'brand', 'model', 'problem'] },
  { key: 'datas', label: 'Datas', fields: ['windows'] },
  { key: 'revisao', label: 'Revisão', fields: ['addressMode', ...addressFieldPaths()] },
];

/** The steps of a form, with the customer step first when the store fills it. */
export function stepsFor(steps: readonly FormStep[], onBehalf: boolean): readonly FormStep[] {
  return onBehalf ? [CUSTOMER_STEP, ...steps] : steps;
}

/** Requests still waiting for a decision of the store. */
export function isOpenRequest(status: ServiceRequestStatus): boolean {
  return status === 'REQUESTED' || status === 'AWAITING_CUSTOMER';
}

/** The conversation stays open until the request ends. */
export function canTalk(status: ServiceRequestStatus): boolean {
  return !['COMPLETED', 'REJECTED', 'CANCELED'].includes(status);
}

const ILLUSTRATIONS: ReadonlyArray<[RegExp, string]> = [
  [/instala/, 'servico-instalacao-ar'],
  [/ar condicionado|split/, 'servico-ar-condicionado'],
  [/freezer/, 'servico-freezer'],
  [/lavadora|lava e seca/, 'servico-lavadora'],
  [/bebedouro|purificador/, 'servico-bebedouro'],
  [/comercia|balc|camara/, 'servico-refrigeracao-comercial'],
];

/** Illustration of a service type, picked by its name; refrigerators are the default. */
export function serviceIllustration(name: string): string {
  const key = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const found = ILLUSTRATIONS.find(([pattern]) => pattern.test(key));
  return `/illustrations/${found ? found[1] : 'servico-geladeira'}.svg`;
}

/** Estimated duration as text: "1h30", "2h" or "45 min". */
export function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)}h${rest ? String(rest).padStart(2, '0') : ''}`;
}

function isoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Days a visit can be asked for: from tomorrow up to 60 days ahead, as YYYY-MM-DD. */
export function availableDays(now: Date = new Date()): string[] {
  return Array.from({ length: MAX_WINDOW_DAYS_AHEAD }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index + 1);
    return isoDay(date);
  });
}

function isVisitWindow(value: unknown, days: readonly string[]): value is VisitWindow {
  const window = value as Partial<VisitWindow> | null;
  return days.includes(String(window?.day)) && String(window?.period) in PERIOD_LABELS;
}

/** The windows of a restored draft that can still be asked for: well formed and not in the past. */
export function stillAvailableWindows(windows: readonly unknown[], now: Date = new Date()): VisitWindow[] {
  const days = availableDays(now);
  return windows.filter((window) => isVisitWindow(window, days));
}

/** Weekly hours keyed by weekday, 0 being Sunday, as the store settings keep them (null is a closed day). */
export type WeeklyHours = Record<string, { opens: string; closes: string } | null>;

function weekdayOf(day: string): string {
  return String(new Date(`${day}T12:00:00Z`).getUTCDay());
}

/**
 * The days of availableDays the store opens: by the weekly hours of Configurações and outside its holiday list
 * (`closed`, as YYYY-MM-DD). The API refuses the holidays as well.
 */
export function openDays(
  hours: WeeklyHours,
  closed: readonly string[] = [],
  now: Date = new Date(),
): string[] {
  return availableDays(now).filter((day) => Boolean(hours[weekdayOf(day)]) && !closed.includes(day));
}

const dayFormatter = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});

/** A calendar day as "segunda-feira, 06/10/2026". */
export function formatDay(day: string): string {
  return dayFormatter.format(new Date(`${day}T12:00:00Z`));
}

export function formatWindow(window: VisitWindow): string {
  return `${formatDay(window.day)}, ${PERIOD_LABELS[window.period].toLowerCase()}`;
}

/** Windows in calendar order, morning before afternoon. */
export function sortWindows<T extends VisitWindow>(windows: readonly T[]): T[] {
  return [...windows].sort((a, b) =>
    `${a.day}${a.period === 'MORNING' ? 0 : 1}`.localeCompare(`${b.day}${b.period === 'MORNING' ? 0 : 1}`),
  );
}

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Sao_Paulo',
});

/** Visit time of a scheduled request: "06/10/2026, 08:00 até 10:00". */
export function formatVisit(appointment: { startsAt: string; endsAt: string }): string {
  return `${formatDateTime(appointment.startsAt)} até ${timeFormatter.format(new Date(appointment.endsAt))}`;
}

function requestCreatedEvent(request: ServiceRequest): TimelineEvent {
  return {
    id: 'created',
    title: 'Solicitação enviada',
    when: formatDateTime(request.createdAt),
    datetime: request.createdAt,
    icon: statusMeta('serviceRequest', 'REQUESTED').icon,
  };
}

function requestCurrentEvent(request: ServiceRequest): TimelineEvent {
  const status = statusMeta('serviceRequest', request.status);
  return {
    id: 'current',
    title: status.label,
    when: formatDateTime(request.updatedAt),
    datetime: request.updatedAt,
    description: request.rejectionReason ?? request.cancellationReason ?? undefined,
    icon: status.icon,
  };
}

/** Short history for BaseTimeline, newest first: the request and its current state. */
export function requestTimeline(request: ServiceRequest): TimelineEvent[] {
  if (request.status === 'REQUESTED') return [requestCreatedEvent(request)];
  return [requestCurrentEvent(request), requestCreatedEvent(request)];
}

/** What happens next, in the words of the counter, for each status of a request (customer view). */
export const REQUEST_NEXT_STEP: Record<ServiceRequestStatus, string> = {
  REQUESTED: 'A loja está analisando seu pedido de visita. A gente responde em até 1 dia útil.',
  AWAITING_CUSTOMER: 'A loja fez uma pergunta. Responda na conversa abaixo para seguir com o agendamento.',
  APPROVED: 'Pedido aprovado! Agora a loja escolhe o técnico e confirma a data da visita.',
  SCHEDULED: 'Visita agendada. O técnico vai até você no horário abaixo.',
  AWAITING_COMPLETION_APPROVAL: 'O técnico registrou o serviço. A loja está conferindo o relatório.',
  COMPLETED: 'Serviço concluído. Obrigado pela confiança!',
  REJECTED: 'A loja não pode atender este pedido. Veja o motivo abaixo.',
  CANCELED: 'Este agendamento foi cancelado.',
};

/** The API rule for customers: a scheduled visit can be canceled on the site until 18:00 of the day before. */
export const CANCEL_RULE =
  'Você pode cancelar pelo site até as 18h do dia anterior à visita. Depois disso, ligue para a loja.';
