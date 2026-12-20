import { expect, test, type APIRequestContext, type Page, type TestInfo } from '@playwright/test';
import { expectAccessibleSettled } from '../support/a11y.js';
import { API, MANAGER, as, call, newCustomer, signInApi, type Account } from '../support/api.js';
import { FRIDGE_REPAIR, serviceTypeId } from '../support/flows.js';
import { signIn } from '../support/session.js';
import { closeToast } from '../support/toast.js';
import { open } from '../support/viewport.js';
import { dayFromToday, isSeededHoliday } from '../support/visit-days.js';

interface Holiday {
  readonly id: number;
  readonly date: string;
  readonly name: string | null;
}

// Far from the two days ahead the other specs ask for, so their visit windows never land on these holidays.
const FIRST_OFFSET = 30;
const SATURDAY = 6;
const VISIT_ADDRESS = {
  cep: '13800061',
  street: 'Rua Doutor Ulhôa Cintra',
  number: '91',
  district: 'Centro',
  city: 'Mogi Mirim',
  state: 'SP',
};

function isWeekday(day: string): boolean {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  return weekday > 0 && weekday < SATURDAY;
}

/**
 * A weekday of its own for each worker running at the same time (parallelIndex), so devices and engines never
 * add or remove the holiday of another; it is a day the store opens, so the picker would offer it.
 */
function workerHoliday(testInfo: TestInfo): string {
  const days = Array.from({ length: 30 }, (_, index) => dayFromToday(FIRST_OFFSET + index));
  return days.filter((day) => isWeekday(day) && !isSeededHoliday(day))[testInfo.parallelIndex]!;
}

/** Removes a holiday left on the day by an interrupted run. */
async function removeHolidayOn(request: APIRequestContext, manager: Account, day: string): Promise<void> {
  const holidays = await call<Holiday[]>(request.get(`${API}/api/v1/holidays`));
  for (const holiday of holidays.filter((item) => item.date === day)) {
    const removed = await request.delete(`${API}/api/v1/holidays/${holiday.id}`, { headers: as(manager) });
    expect(removed.status()).toBe(204);
  }
}

/** The day as the list and the picker show it: "segunda-feira, 18/01/2027". */
function shownDay(day: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}

async function offeredDays(page: Page): Promise<string[]> {
  return page
    .getByLabel('Dia', { exact: true })
    .evaluate((select: HTMLSelectElement) => [...select.options].map((option) => option.value));
}

test.describe('RF-42 feriados', { tag: '@RF-42' }, () => {
  test('o gerente cadastra e exclui um feriado em Configurações e a API recusa visita nesse dia', async ({
    page,
    request,
  }, testInfo) => {
    const day = workerHoliday(testInfo);
    const manager = await signInApi(request, MANAGER);
    await removeHolidayOn(request, manager, day);
    const name = `Feriado ${testInfo.project.name}`;
    try {
      await signIn(page, MANAGER);
      await open(page, '/configuracoes');
      await expect(page.getByRole('heading', { name: 'Feriados e dias fechados' })).toBeVisible();
      await expect(page.getByRole('heading', { name: 'Dados da loja' })).toHaveCount(0);
      await page.getByRole('button', { name: 'Novo feriado' }).click();
      const dialog = page.getByRole('dialog');
      await dialog.getByLabel('Dia').fill(day);
      await dialog.getByLabel('Nome').fill(name);
      await expectAccessibleSettled(page);
      await page.getByRole('button', { name: 'Salvar feriado' }).click();
      await closeToast(page, `Pronto! ${name} em ${shownDay(day)} está na lista.`);
      const actions = page.getByRole('button', { name: `Ações de ${name} em ${shownDay(day)}` });
      await expect(actions).toBeVisible();
      await expectAccessibleSettled(page);

      const customer = await newCustomer(request, testInfo, `Feriado ${testInfo.project.name} ${Date.now()}`);
      const refused = await request.post(`${API}/api/v1/service-requests`, {
        headers: as(customer, true),
        data: {
          serviceTypeId: await serviceTypeId(request, FRIDGE_REPAIR),
          productKind: 'Geladeira duplex',
          problem: 'Não gela desde ontem à noite.',
          windows: [{ day, period: 'MORNING' }],
          address: VISIT_ADDRESS,
        },
      });
      expect(refused.status()).toBe(422);
      expect(await refused.text()).toContain('A loja fecha neste dia (feriado). Escolha outra data.');

      await actions.click();
      await page.getByRole('menuitem', { name: 'Excluir' }).click();
      await page.getByRole('button', { name: 'Excluir feriado' }).click();
      await closeToast(page, `${name} saiu da lista.`);
      await expect(actions).toHaveCount(0);
    } finally {
      await removeHolidayOn(request, manager, day);
    }
  });

  test('o calendário da visita não oferece o dia do feriado', async ({ page, request }, testInfo) => {
    const day = workerHoliday(testInfo);
    const manager = await signInApi(request, MANAGER);
    await removeHolidayOn(request, manager, day);
    const data = { date: day, name: `Fechado ${testInfo.project.name}` };
    await call(request.post(`${API}/api/v1/holidays`, { headers: as(manager), data }));
    try {
      const customer = await newCustomer(
        request,
        testInfo,
        `Calendário ${testInfo.project.name} ${Date.now()}`,
      );
      await signIn(page, customer.email);
      await open(page, `/agendar?servico=${await serviceTypeId(request, FRIDGE_REPAIR)}`);
      await page.getByRole('button', { name: 'Continuar' }).click();
      await page.getByLabel('Aparelho').fill('Geladeira duplex');
      await page.getByLabel('Problema').fill('Não gela embaixo desde ontem.');
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(page.getByTestId('step-title')).toHaveText('Quais dias ficam bons?');
      await expect.poll(() => offeredDays(page)).not.toContain(day);
      expect((await offeredDays(page)).length).toBeGreaterThan(0);
      await expectAccessibleSettled(page);
    } finally {
      await removeHolidayOn(request, manager, day);
    }
  });
});
