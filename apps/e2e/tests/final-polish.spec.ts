import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { expectAccessibleSettled } from '../support/a11y.js';
import { ADMIN, API, MANAGER, TECHNICIAN, as, call, newCustomer, signInApi } from '../support/api.js';
import {
  FRIDGE_REPAIR,
  approveRequest,
  newProduct,
  placeOrder,
  requestService,
  scheduleVisit,
  serviceTypeId,
} from '../support/flows.js';
import { signIn } from '../support/session.js';
import { open } from '../support/viewport.js';

// Polish items left by the QA pass and the code review (fix/final-polish), one test per visible fix.

type WeeklyHours = Record<string, { opens: string; closes: string } | null>;

/** Weekdays (0 is Sunday) of the days the visit picker offers. */
async function offeredWeekdays(page: Page): Promise<number[]> {
  const days = await page
    .getByLabel('Dia', { exact: true })
    .evaluate((select: HTMLSelectElement) => [...select.options].map((option) => option.value));
  return [...new Set(days.map((day) => new Date(`${day}T12:00:00Z`).getUTCDay()))];
}

/** Moves the booking wizard from the preselected service to the appliance step. */
async function toApplianceStep(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continuar' }).click();
  await expect(page.getByTestId('step-title')).toHaveText('Qual é o aparelho e o que ele tem?');
}

test.describe('acabamento final', () => {
  test('o calendário da visita só oferece os dias em que a loja abre', async ({
    page,
    request,
  }, testInfo) => {
    const customer = await newCustomer(request, testInfo, `Dias ${testInfo.project.name} ${Date.now()}`);
    const store = await call<{ openingHours: WeeklyHours }>(request.get(`${API}/api/v1/store`));
    const fridge = await serviceTypeId(request, FRIDGE_REPAIR);
    await signIn(page, customer.email);
    await open(page, `/agendar?servico=${fridge}`);
    await toApplianceStep(page);
    await page.getByLabel('Aparelho').fill('Geladeira duplex');
    await page.getByLabel('Problema').fill('Não gela embaixo desde ontem.');
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByTestId('step-title')).toHaveText('Quais dias ficam bons?');
    const offered = await offeredWeekdays(page);
    expect(offered.length).toBeGreaterThan(0);
    for (const weekday of offered) expect(store.openingHours[String(weekday)]).toBeTruthy();
    await expectAccessibleSettled(page);
  });

  test('o agendamento meio preenchido volta depois de recarregar a página', async ({
    page,
    request,
  }, testInfo) => {
    const customer = await newCustomer(request, testInfo, `Rascunho ${testInfo.project.name} ${Date.now()}`);
    const fridge = await serviceTypeId(request, FRIDGE_REPAIR);
    await signIn(page, customer.email);
    await open(page, `/agendar?servico=${fridge}`);
    await toApplianceStep(page);
    await page.getByLabel('Aparelho').fill('Freezer horizontal');
    await page.getByLabel('Problema').fill('Faz barulho alto à noite.');

    await open(page, `/agendar?servico=${fridge}`);
    await expect(page.getByTestId('draft-restored')).toContainText('Continuamos de onde você parou');
    await toApplianceStep(page);
    await expect(page.getByLabel('Aparelho')).toHaveValue('Freezer horizontal');
    await expect(page.getByLabel('Problema')).toHaveValue('Faz barulho alto à noite.');
    await expectAccessibleSettled(page);
  });

  test('a auditoria mostra o pedido pelo código do cliente e o que mudou em palavras', async ({
    page,
    request,
  }, testInfo) => {
    test.slow();
    const admin = await signInApi(request, ADMIN);
    const customer = await newCustomer(request, testInfo, `Auditoria ${testInfo.project.name} ${Date.now()}`);
    const product = await newProduct(request, admin, `Peça ${randomUUID()}`);
    const order = await placeOrder(request, customer, product.id);
    await call(request.post(`${API}/api/v1/orders/${order.id}/ready-for-pickup`, { headers: as(admin) }));

    await signIn(page, ADMIN);
    // Newest first: the entry of this order is on the first page even with other devices running.
    await open(page, '/auditoria');
    const entry = page.getByRole('listitem').filter({ hasText: `Separação em Pedidos ${order.number}` });
    await entry.getByText(`Separação em Pedidos ${order.number}`).click();
    const changes = entry.getByRole('table', { name: 'O que mudou' });
    await expect(changes.getByRole('row', { name: /Situação/ })).toContainText('Em análise');
    await expect(changes.getByRole('row', { name: /Situação/ })).toContainText('Aguardando retirada');
    await expect(entry.getByText('"status": "PENDING_REVIEW"')).toBeHidden();
    await entry.getByText('Ver detalhes técnicos').click();
    await expect(entry.getByText('"status": "PENDING_REVIEW"')).toBeVisible();
    await expectAccessibleSettled(page);
  });

  test('cada técnico da legenda da agenda tem uma cor só dele', async ({ page }) => {
    await signIn(page, MANAGER);
    await open(page, '/agenda');
    const dots = page.getByRole('list', { name: 'Cores dos técnicos' }).getByRole('listitem').locator('span');
    await expect(dots.first()).toBeVisible();
    const colors = await dots.evaluateAll((items) =>
      items.map((dot) => getComputedStyle(dot).backgroundColor),
    );
    // The palette has 8 colors: a larger team (other tests add technicians) repeats them only past the eighth.
    expect(new Set(colors).size).toBe(Math.min(colors.length, 8));
  });

  test('a lista de agendamentos do cliente mostra a data da visita inteira', async ({
    page,
    request,
  }, testInfo) => {
    const manager = await signInApi(request, MANAGER);
    const technician = await signInApi(request, TECHNICIAN);
    const customer = await newCustomer(request, testInfo, `Lista ${testInfo.project.name} ${Date.now()}`);
    const requestId = await requestService(request, customer, 'Geladeira não gela.');
    await approveRequest(request, manager, requestId);
    await scheduleVisit(request, manager, requestId, technician);

    await signIn(page, customer.email);
    await open(page, '/minha-conta/agendamentos');
    const meta = page.getByText(`com ${technician.name}`);
    await expect(meta).toBeVisible();
    const cut = await meta.evaluate((line) => line.scrollWidth > line.clientWidth);
    expect(cut).toBe(false);
    await expectAccessibleSettled(page);
  });

  test('um 429 ao renovar a sessão não tira a pessoa da conta', async ({ page }) => {
    await signIn(page, MANAGER);
    let refused = 0;
    await page.route('**/api/v1/auth/sessions/refresh', async (route) => {
      if (refused >= 2) return route.continue();
      refused += 1;
      return route.fulfill({ status: 429, contentType: 'application/problem+json', body: '{}' });
    });
    await open(page, '/painel');
    await expect(page).toHaveURL(/\/painel/);
    expect(refused).toBe(2);
    await expect(page.getByRole('heading', { name: 'Esta tela não faz parte do seu acesso' })).toHaveCount(0);
  });
});
