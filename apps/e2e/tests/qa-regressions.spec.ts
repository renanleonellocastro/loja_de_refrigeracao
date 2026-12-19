import { randomUUID } from 'node:crypto';
import { expect, test, type ConsoleMessage, type Page } from '@playwright/test';
import { expectAccessibleSettled } from '../support/a11y.js';
import { ADMIN, API, MANAGER, TECHNICIAN, as, call, newCustomer, signInApi } from '../support/api.js';
import {
  answerQuote,
  approveRequest,
  newProduct,
  requestQuote,
  requestService,
  scheduleVisit,
} from '../support/flows.js';
import { waitForEmail } from '../support/mailpit.js';
import { signIn } from '../support/session.js';
import { deviceOf, open, search } from '../support/viewport.js';

// Regressions found walking every role by hand after the UI redesign (fix/qa-pass).

const CUSTOMER = 'cliente@castro.dev';
const VISIT_ADDRESS = {
  cep: '13800061',
  street: 'Rua Doutor Ulhôa Cintra',
  number: '91',
  district: 'Centro',
  city: 'Mogi Mirim',
  state: 'SP',
};
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** Console errors and warnings of the page, so a test can prove none of them came from Vue. */
function consoleProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message: ConsoleMessage) => {
    if (message.type() === 'error' || message.type() === 'warning') problems.push(message.text());
  });
  return problems;
}

/** YYYY-MM-DD in São Paulo, `days` from today. */
function dayFromToday(days: number): string {
  const date = new Date(Date.now() + days * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(date);
}

test.describe('regressões da revisão por papel', () => {
  test('a agenda pinta cada atendimento com a cor do técnico da legenda', async ({
    page,
    request,
  }, testInfo) => {
    test.skip(
      deviceOf(testInfo) === 'celular',
      'O celular mostra a lista do dia, que já usa a cor no marcador.',
    );
    const manager = await signInApi(request, MANAGER);
    const technician = await signInApi(request, TECHNICIAN);
    const customer = await newCustomer(request, testInfo, `Cor ${testInfo.project.name} ${Date.now()}`);
    const requestId = await requestService(request, customer, 'Geladeira não gela.');
    await approveRequest(request, manager, requestId);
    const visitId = await scheduleVisit(request, manager, requestId, technician);
    const visit = await call<{ startsAt: string }>(
      request.get(`${API}/api/v1/appointments/${visitId}`, { headers: as(manager) }),
    );

    await signIn(page, MANAGER);
    // The calendar opens on the week of the visit, which may be weeks ahead.
    await page.clock.setSystemTime(new Date(visit.startsAt));
    await open(page, '/agenda');
    const event = page.locator('.rc-fc-event').filter({ hasText: customer.name });
    await expect(event).toBeVisible();
    const legend = page.getByRole('listitem').filter({ hasText: technician.name }).locator('span').first();
    const color = await legend.evaluate((dot) => getComputedStyle(dot).backgroundColor);
    await expect(event).toHaveCSS('background-color', color);
  });

  test('o gerente que abre uma tela do super usuário lê quem pode abri-la', async ({ page }) => {
    await signIn(page, MANAGER);
    await open(page, '/configuracoes');
    await expect(page.getByRole('heading', { name: 'Esta tela não faz parte do seu acesso' })).toBeVisible();
    await expect(page.getByText('só para a equipe')).toHaveCount(0);
    await expectAccessibleSettled(page);
  });

  test('as contagens das listas usam singular quando há um resultado', async ({ page, request }) => {
    test.slow();
    const admin = await signInApi(request, ADMIN);
    // A random token, so the fuzzy product search finds no product of another device or run.
    const token = randomUUID().replaceAll('-', '');
    await newProduct(request, admin, `Peça ${token}`);
    await signIn(page, ADMIN);

    await open(page, '/clientes');
    await search(page, 'Buscar clientes', CUSTOMER, '/api/v1/users');
    await expect(page.getByRole('status').filter({ hasText: 'encontrado' })).toHaveText('1 encontrado');

    await open(page, '/produtos/gerenciar');
    await search(page, 'Buscar produtos', token, '/api/v1/products');
    await expect(page.getByRole('status').filter({ hasText: 'encontrado' })).toHaveText(
      '1 produto encontrado',
    );

    await open(page, '/balcao');
    await page.getByLabel('Cliente', { exact: true }).fill(CUSTOMER);
    await expect(page.getByRole('status').filter({ hasText: 'cliente' })).toHaveText('1 cliente encontrado');
  });

  test('o aviso da visita de um orçamento aceito não repete o serviço', async ({ page, request }) => {
    const manager = await signInApi(request, MANAGER);
    const customer = await signInApi(request, CUSTOMER);
    const quoteId = await requestQuote(request, customer, 'Geladeira faz barulho.');
    await answerQuote(request, manager, quoteId);
    const windows = [{ day: dayFromToday(2), period: 'AFTERNOON' }];
    const accepted = await call<{ serviceRequestId: number }>(
      request.post(`${API}/api/v1/quotes/${quoteId}/acceptance`, {
        headers: as(customer),
        data: { windows, address: VISIT_ADDRESS },
      }),
    );

    const subject = `Recebemos sua solicitação nº ${accepted.serviceRequestId}`;
    const email = await waitForEmail(request, customer.email, subject);
    expect(email.text).toContain('Recebemos o pedido de conserto de geladeira.');
    expect(email.text).not.toContain('para Conserto de geladeira');

    await signIn(page, CUSTOMER);
    await open(page, '/notificacoes');
    await expect(page.getByText('Recebemos o pedido de conserto de geladeira.').first()).toBeVisible();
  });

  test('as fotos do produto dizem quantas cabem por envio e no total', async ({
    page,
    request,
  }, testInfo) => {
    const admin = await signInApi(request, ADMIN);
    const product = await newProduct(request, admin, `Fotos ${testInfo.project.name} ${Date.now()}`);
    await signIn(page, ADMIN);
    await open(page, `/produtos/gerenciar/${product.id}?aba=fotos`);
    await expect(page.getByText('até 10 por envio. O produto ainda tem lugar para 20 fotos.')).toBeVisible();
    await expect(page.getByText(/Cabem mais/)).toHaveCount(0);
  });

  test('excluir categoria com um produto fala no singular', async ({ page, request }, testInfo) => {
    const admin = await signInApi(request, ADMIN);
    const name = `Uma peça ${testInfo.project.name} ${Date.now()}`;
    const category = await call<{ id: number }>(
      request.post(`${API}/api/v1/categories`, { headers: as(admin, true), data: { name } }),
    );
    const data = { name, categoryId: category.id, priceCents: 1_000, initialStock: 1 };
    await call(request.post(`${API}/api/v1/products`, { headers: as(admin, true), data }));

    await signIn(page, ADMIN);
    await open(page, '/categorias');
    await page.getByRole('button', { name: `Ações de ${name}` }).click();
    await page.getByRole('menuitem', { name: 'Excluir' }).click();
    const dialog = page.getByRole('dialog', { name: `Excluir a categoria ${name}?` });
    await expect(dialog).toContainText('Ela tem 1 produto. Escolha para onde ele vai antes de excluir.');
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
  });

  test('a revisão do pedido de orçamento conta as fotos', async ({ page }) => {
    await signIn(page, CUSTOMER);
    await open(page, '/orcamento');
    await page.locator('label', { hasText: 'Conserto de geladeira' }).click();
    await page.getByLabel('Descrição').fill('Geladeira faz barulho alto à noite.');
    await page.locator('input[type="file"][multiple]').setInputFiles({
      name: 'geladeira.png',
      mimeType: 'image/png',
      buffer: PIXEL,
    });
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(page.getByTestId('step-title')).toHaveText('Confira e peça');
    await expect(page.getByText('1 foto', { exact: true })).toBeVisible();
    await expect(page.getByText('1 de 6', { exact: true })).toHaveCount(0);
  });

  test('o carrinho do visitante não quebra a hidratação ao recarregar', async ({ page }) => {
    const problems = consoleProblems(page);
    await open(page, '/produtos/compressor-embraco-1-4-hp');
    await page.getByRole('button', { name: 'Adicionar ao carrinho' }).click();
    await expect(page.locator('a[href="/carrinho"]').first()).toContainText('1');
    problems.length = 0;
    await open(page, '/produtos/compressor-embraco-1-4-hp');
    await open(page, '/produtos');
    expect(problems.filter((text) => /hydration/i.test(text))).toEqual([]);
  });

  test('o campo numérico das configurações não avisa tipo errado', async ({ page }) => {
    const problems = consoleProblems(page);
    await signIn(page, ADMIN);
    await open(page, '/configuracoes');
    await page.getByLabel('Estoque mínimo padrão').fill('7');
    await expect(page.getByLabel('Estoque mínimo padrão')).toHaveValue('7');
    expect(problems.filter((text) => /Invalid prop/.test(text))).toEqual([]);
  });
});
