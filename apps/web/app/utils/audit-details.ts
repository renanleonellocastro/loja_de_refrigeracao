import { orderNumber, type ApiSchemas } from '@rc/contracts';
import { formatDateTime, formatMoney } from './masks';
import { statusMeta, type StatusKind } from './status';

type AuditLog = ApiSchemas['AuditLog'];

/** One field the action changed, in the words of the store: "Preço", "R$ 10,00", "R$ 12,00". */
export interface AuditChange {
  field: string;
  before: string;
  after: string;
}

const EMPTY = '—';
const COMPOSITE = 'Vários dados (veja os detalhes técnicos)';
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

/** Bookkeeping the person did not change, or secrets that never help reading an entry. */
const HIDDEN_FIELDS = new Set(['id', 'version', 'createdAt', 'updatedAt', 'searchText', 'passwordHash']);

const STATUS_KINDS: Record<string, StatusKind> = {
  order: 'order',
  serviceRequest: 'serviceRequest',
  quote: 'quote',
};

/** Names of the fields the API records, as the screens call them. Unknown fields keep their code. */
const FIELD_LABELS: Record<string, string> = {
  value: 'Valor',
  name: 'Nome',
  legalName: 'Razão social',
  cnpj: 'CNPJ',
  cpf: 'CPF',
  email: 'E-mail',
  phone: 'Telefone',
  whatsapp: 'WhatsApp',
  role: 'Papel',
  active: 'Ativo',
  status: 'Situação',
  title: 'Título',
  description: 'Descrição',
  slug: 'Endereço da página',
  brand: 'Marca',
  model: 'Modelo',
  priceCents: 'Preço',
  unitPriceCents: 'Preço unitário',
  totalCents: 'Total',
  amountCents: 'Valor',
  stockAvailable: 'Estoque disponível',
  stockMin: 'Estoque mínimo',
  defaultStockMin: 'Estoque mínimo padrão',
  quantity: 'Quantidade',
  reason: 'Motivo',
  type: 'Tipo',
  categoryId: 'Categoria (nº)',
  position: 'Posição',
  movedProducts: 'Produtos movidos',
  movedTo: 'Movidos para a categoria (nº)',
  imageIds: 'Ordem das fotos',
  imageId: 'Foto (nº)',
  coverId: 'Foto de capa (nº)',
  isCover: 'Capa',
  keys: 'Arquivos',
  key: 'Arquivo',
  productKind: 'Aparelho',
  problem: 'Problema',
  notes: 'Observações',
  included: 'O que está incluído',
  validUntil: 'Válido até',
  startsAt: 'Início',
  endsAt: 'Fim',
  employeeId: 'Técnico (nº)',
  customerId: 'Cliente (nº)',
  serviceTypeId: 'Tipo de serviço (nº)',
  serviceRequestId: 'Solicitação (nº)',
  estimatedMinutes: 'Duração estimada (minutos)',
  address: 'Endereço',
  openingHours: 'Horário de funcionamento',
  date: 'Dia',
  notificationEmails: 'E-mails de aviso',
  cancellationReason: 'Motivo do cancelamento',
  rejectionReason: 'Motivo da recusa',
  declineReason: 'Motivo da recusa',
  reworkComment: 'O que ajustar',
  defectFound: 'Defeito encontrado',
  defectDescription: 'Defeito',
  repairDescription: 'Reparo feito',
  submittedAt: 'Enviado em',
  approvedAt: 'Aprovado em',
  answeredAt: 'Respondido em',
  decidedAt: 'Decidido em',
  archivedAt: 'Arquivado em',
  deletedAt: 'Excluído em',
  emailVerifiedAt: 'E-mail confirmado em',
};

/** "Pedidos RC-000001" for orders, as customers see them; "nº 12" for everything else. */
export function auditReference(log: Pick<AuditLog, 'resourceType' | 'resourceId'>): string {
  if (!log.resourceId) return '';
  const id = Number(log.resourceId);
  return log.resourceType === 'order' && Number.isInteger(id) ? orderNumber(id) : `nº ${log.resourceId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Records read field by field; a lone value (a list of ids, a number) reads as one field, "Valor". */
function fieldsOf(value: unknown): Record<string, unknown> {
  if (value === null || value === undefined) return {};
  return isRecord(value) ? value : { value };
}

function formatText(field: string, text: string, resourceType: string): string {
  const kind = STATUS_KINDS[resourceType];
  if (field === 'status' && kind) return statusMeta(kind, text).label;
  return ISO_INSTANT.test(text) ? formatDateTime(text) : text;
}

function formatList(list: unknown[]): string {
  if (list.length === 0) return EMPTY;
  return list.every((item) => !isRecord(item) && !Array.isArray(item)) ? list.join(', ') : COMPOSITE;
}

function formatScalar(field: string, value: number | boolean): string {
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  return field.endsWith('Cents') ? formatMoney(value) : value.toLocaleString('pt-BR');
}

/** A value as the screens show it: money, dates, statuses and yes or no instead of raw codes. */
export function formatAuditValue(field: string, value: unknown, resourceType: string): string {
  if (value === null || value === undefined || value === '') return EMPTY;
  if (typeof value === 'string') return formatText(field, value, resourceType);
  if (typeof value === 'number' || typeof value === 'boolean') return formatScalar(field, value);
  return Array.isArray(value) ? formatList(value) : COMPOSITE;
}

function changed(before: unknown, after: unknown): boolean {
  return JSON.stringify(before) !== JSON.stringify(after);
}

/** The fields the action changed, created or removed, with readable names and values. */
export function auditChanges(log: Pick<AuditLog, 'before' | 'after' | 'resourceType'>): AuditChange[] {
  const before = fieldsOf(log.before);
  const after = fieldsOf(log.after);
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  const shown = fields.filter((field) => !HIDDEN_FIELDS.has(field) && changed(before[field], after[field]));
  return shown.map((field) => ({
    field: FIELD_LABELS[field] ?? field,
    before: formatAuditValue(field, before[field], log.resourceType),
    after: formatAuditValue(field, after[field], log.resourceType),
  }));
}
