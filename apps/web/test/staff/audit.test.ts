import { mountSuspended } from '@nuxt/test-utils/runtime';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AuditPage from '~/pages/auditoria.vue';
import { useAuthStore } from '~/stores/auth';
import { auditChanges, auditReference, formatAuditValue } from '~/utils/audit-details';
import { mockApi, session } from '../support/api';

const ADMIN = { id: 1, name: 'Eduardo Castro', email: 'admin@castro.dev', role: 'ADMIN' as const };

const entry = (extra: Record<string, unknown> = {}) => ({
  id: 1,
  actorId: 1,
  action: 'order.markReady',
  resourceType: 'order',
  resourceId: '1',
  before: { id: 1, status: 'PENDING_REVIEW', totalCents: 1200 },
  after: { id: 1, status: 'READY_FOR_PICKUP', totalCents: 1200 },
  ip: '127.0.0.1',
  createdAt: '2026-10-03T15:00:00.000Z',
  ...extra,
});

afterEach(() => {
  useAuthStore().clear();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('audit details', () => {
  it('names orders by the public code and other records by number', () => {
    expect(auditReference({ resourceType: 'order', resourceId: '1' })).toBe('RC-000001');
    expect(auditReference({ resourceType: 'order', resourceId: 'abc' })).toBe('nº abc');
    expect(auditReference({ resourceType: 'product', resourceId: '12' })).toBe('nº 12');
    expect(auditReference({ resourceType: 'store', resourceId: null })).toBe('');
  });

  it('formats values as the screens show them', () => {
    expect(formatAuditValue('name', null, 'product')).toBe('—');
    expect(formatAuditValue('name', '', 'product')).toBe('—');
    expect(formatAuditValue('name', 'Compressor', 'product')).toBe('Compressor');
    expect(formatAuditValue('status', 'CANCELED', 'order')).toBe('Cancelado');
    expect(formatAuditValue('status', 'ACTIVE', 'user')).toBe('ACTIVE');
    expect(formatAuditValue('startsAt', '2026-10-07T11:00:00.000Z', 'appointment')).toBe('07/10/2026, 08:00');
    expect(formatAuditValue('priceCents', 1200, 'product')).toContain('12,00');
    expect(formatAuditValue('stockAvailable', 1500, 'product')).toBe('1.500');
    expect(formatAuditValue('active', true, 'serviceType')).toBe('Sim');
    expect(formatAuditValue('active', false, 'serviceType')).toBe('Não');
    expect(formatAuditValue('value', [3, 1, 2], 'category')).toBe('3, 1, 2');
    expect(formatAuditValue('value', [], 'category')).toBe('—');
    expect(formatAuditValue('items', [{ id: 1 }], 'order')).toContain('detalhes técnicos');
    expect(formatAuditValue('address', { cep: '13800061' }, 'user')).toContain('detalhes técnicos');
  });

  it('lists only the fields that changed, with readable names', () => {
    expect(auditChanges(entry())).toEqual([
      { field: 'Situação', before: 'Em análise', after: 'Aguardando retirada' },
    ]);
    expect(auditChanges({ resourceType: 'category', before: [1, 2], after: [2, 1] })).toEqual([
      { field: 'Valor', before: '1, 2', after: '2, 1' },
    ]);
    expect(auditChanges({ resourceType: 'product', before: null, after: { unknownField: 'x' } })).toEqual([
      { field: 'unknownField', before: '—', after: 'x' },
    ]);
  });
});

describe('audit page details', () => {
  it('shows the order code, the readable changes and the raw record behind a toggle', async () => {
    useAuthStore().apply(session(ADMIN));
    const unchanged = entry({ id: 2, action: 'order.update', after: entry().before });
    mockApi()
      .on('GET /api/v1/users', { body: { data: [], meta: { page: 1, pageSize: 100, total: 0 } } })
      .on('GET /api/v1/audit-logs', {
        body: { data: [entry(), unchanged], meta: { page: 1, pageSize: 20, total: 2 } },
      });
    const wrapper = await mountSuspended(AuditPage, { attachTo: document.body });
    await flushPromises();
    expect(wrapper.text()).toContain('Separação em Pedidos RC-000001');
    expect(wrapper.text()).not.toContain('Pedidos nº');
    const table = wrapper.find('table');
    expect(table.text()).toContain('Situação');
    expect(table.text()).toContain('Em análise');
    expect(table.text()).toContain('Aguardando retirada');
    expect(wrapper.text()).toContain('Esta ação não mudou nenhum dado');
    expect(wrapper.findAll('summary').map((item) => item.text())).toContain('Ver detalhes técnicos');
    expect(wrapper.text()).toContain('"status": "PENDING_REVIEW"');
  });
});
