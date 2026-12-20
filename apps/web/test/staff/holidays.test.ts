import { mountSuspended } from '@nuxt/test-utils/runtime';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useConfirm } from '~/composables/useConfirm';
import { useToast } from '~/composables/useToast';
import SettingsPage from '~/pages/configuracoes.vue';
import { useAuthStore } from '~/stores/auth';
import {
  holidayDay,
  holidayFormFrom,
  holidayFormToApi,
  holidayTitle,
  validateHolidayForm,
  type Holiday,
} from '~/utils/holidays';
import { MANAGER_USER, click, fill, mockApi, problem, session, submit } from '../support/api';
import { settle, text } from '../support/staff';

const LIST = 'GET /api/v1/holidays';
const CHRISTMAS: Holiday = { id: 1, date: '2026-12-25', name: 'Natal' };
const DAY_OFF: Holiday = { id: 2, date: '2026-12-26', name: null };
const toastTitles = () => useToast().toasts.value.map((toast) => toast.title);

/** Opens the actions menu of a holiday row and picks one of its items. */
async function choose(holiday: Holiday, action: string): Promise<void> {
  const label = `Ações de ${holidayTitle(holiday)} em ${holidayDay(holiday)}`;
  const trigger = document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
  trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  await settle();
  const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  items.find((item) => item.textContent?.trim() === action)!.click();
  await settle();
}

async function mountAsManager() {
  useAuthStore().apply(session(MANAGER_USER));
  const wrapper = await mountSuspended(SettingsPage, { attachTo: document.body });
  await settle();
  return wrapper;
}

afterEach(async () => {
  useAuthStore().clear();
  useToast().clear();
  useConfirm().settle(false);
  await settle();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('holiday helpers', () => {
  it('checks, converts and describes a holiday', () => {
    expect(holidayFormFrom(null)).toEqual({ date: '', name: '' });
    expect(holidayFormFrom(DAY_OFF)).toEqual({ date: '2026-12-26', name: '' });
    expect(validateHolidayForm({ date: '', name: '' })).toEqual({
      date: 'Escolha o dia em que a loja fecha.',
    });
    expect(validateHolidayForm({ date: '2026-12-25', name: 'x'.repeat(81) })).toEqual({
      name: 'Use até 80 letras no nome.',
    });
    expect(validateHolidayForm({ date: '2026-12-25', name: 'Natal' })).toEqual({});
    expect(holidayFormToApi({ date: '2026-12-25', name: '  ' })).toEqual({ date: '2026-12-25', name: null });
    expect(holidayTitle(DAY_OFF)).toBe('Loja fechada');
    expect(holidayDay(CHRISTMAS)).toBe('sexta-feira, 25/12/2026');
  });
});

describe('holiday list in Configurações', () => {
  it('shows only the holidays to a manager and retries a failed load', async () => {
    const api = mockApi().on(LIST, problem(500, 'Erro.'), { body: [] });
    const wrapper = await mountAsManager();
    expect(api.called('GET /api/v1/store/settings')).toHaveLength(0);
    expect(wrapper.text()).toContain('Algo esquentou por aqui');
    click('Tentar de novo');
    await wrapper.vm.$nextTick();
    expect(wrapper.text()).toContain('Carregando feriados…');
    await settle();
    expect(wrapper.text()).toContain('Nenhum feriado daqui para frente.');
    wrapper.unmount();
  });

  it('adds a holiday after checking the day and shows the refusal of the API', async () => {
    const api = mockApi()
      .on(LIST, { body: [] }, { body: [CHRISTMAS] })
      .on('POST /api/v1/holidays', problem(409, 'Dia já cadastrado'), { status: 201, body: CHRISTMAS });
    const wrapper = await mountAsManager();
    click('Novo feriado');
    await settle();
    submit('Salvar feriado');
    await settle();
    expect(text()).toContain('Escolha o dia em que a loja fecha.');
    await fill('Dia', '2026-12-25');
    await fill('Nome', ' Natal ');
    submit('Salvar feriado');
    await settle();
    expect(toastTitles()).toContain('Dia já cadastrado');
    submit('Salvar feriado');
    await settle();
    expect(api.called('POST /api/v1/holidays')[1]!.body).toEqual({ date: '2026-12-25', name: 'Natal' });
    expect(toastTitles()).toContain('Pronto! Natal em sexta-feira, 25/12/2026 está na lista.');
    expect(wrapper.text()).toContain('Natal');
    wrapper.unmount();
  });

  it('changes and removes holidays, asking before removing', async () => {
    const api = mockApi()
      .on(LIST, { body: [CHRISTMAS, DAY_OFF] })
      .on('PATCH /api/v1/holidays/2', { body: { ...DAY_OFF, name: 'Folga' } })
      .on('DELETE /api/v1/holidays/1', problem(404, 'Feriado não encontrado.'), { status: 204 });
    const wrapper = await mountAsManager();
    expect(wrapper.text()).toContain('Loja fechada');
    await choose(DAY_OFF, 'Alterar');
    await fill('Nome', 'Folga');
    submit('Salvar feriado');
    await settle();
    expect(api.called('PATCH /api/v1/holidays/2')[0]!.body).toEqual({ date: '2026-12-26', name: 'Folga' });
    await choose(CHRISTMAS, 'Excluir');
    expect(useConfirm().current.value!.title).toBe('Excluir Natal?');
    useConfirm().settle(false);
    await choose(CHRISTMAS, 'Excluir');
    useConfirm().settle(true);
    await settle();
    expect(toastTitles()).toContain('Feriado não encontrado.');
    await choose(CHRISTMAS, 'Excluir');
    useConfirm().settle(true);
    await settle();
    expect(api.called('DELETE /api/v1/holidays/1')).toHaveLength(2);
    expect(toastTitles()).toContain('Natal saiu da lista.');
    click('Novo feriado');
    await settle();
    click('Cancelar');
    await settle();
    expect(document.querySelector('#holiday-form')).toBeNull();
    click('Novo feriado');
    await settle();
    wrapper.findComponent({ name: 'BaseDialog' }).vm.$emit('update:open', false);
    await settle();
    expect(document.querySelector('#holiday-form')).toBeNull();
    wrapper.unmount();
  });
});
