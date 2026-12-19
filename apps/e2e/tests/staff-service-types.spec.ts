import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { expectAccessibleSettled } from '../support/a11y.js';
import { closeToast, closeWelcomeToast } from '../support/toast.js';
import { hasHorizontalScroll, open } from '../support/viewport.js';

// Runs against the real API started by `pnpm --filter @rc/api e2e:stack` (development seed).
const API = process.env.E2E_API_URL ?? 'http://localhost:3001';
const PASSWORD = 'Castro-Dev-2026';
const ADMIN = 'admin@castro.dev';

async function signIn(page: Page, email: string, landing: RegExp): Promise<void> {
  await open(page, '/entrar');
  await page.getByLabel('Email').fill(email);
  await page.locator('input[autocomplete="current-password"]').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(page).toHaveURL(landing);
  await closeWelcomeToast(page);
}

async function adminHeaders(request: APIRequestContext): Promise<Record<string, string>> {
  const session = await request.post(`${API}/api/v1/auth/sessions`, {
    data: { email: ADMIN, password: PASSWORD },
  });
  return { authorization: `Bearer ${((await session.json()) as { accessToken: string }).accessToken}` };
}

/**
 * Deletes, through the API, the types whose name starts with this prefix. A test that stops before deleting its type
 * would otherwise leave it in the public catalog, where it lengthens the lists other specs click through.
 */
async function deleteServiceTypes(request: APIRequestContext, prefix: string): Promise<void> {
  const headers = await adminHeaders(request);
  const response = await request.get(`${API}/api/v1/service-types`, { headers });
  const types = (await response.json()) as { id: number; name: string }[];
  for (const type of types.filter(({ name }) => name.startsWith(prefix))) {
    await request.delete(`${API}/api/v1/service-types/${type.id}`, { headers });
  }
}

test.describe('RF-24 tipos de reparo e manutenção', { tag: '@RF-24' }, () => {
  let leftover: string | undefined;
  test.afterEach(async ({ request }) => {
    if (leftover) await deleteServiceTypes(request, leftover);
    leftover = undefined;
  });

  test('o super usuário cadastra, altera, desativa e exclui um tipo de serviço', async ({
    page,
  }, testInfo) => {
    // Create, edit, toggle twice and delete with accessibility scans: WebKit on the CI runner passes the default 30 s.
    test.slow();
    // Every device project writes to the same database, so the name is unique per run.
    const name = `Revisão ${testInfo.project.name} ${Date.now()}`;
    const edited = `${name} completa`;
    leftover = name;

    await signIn(page, ADMIN, /\/painel/);
    await open(page, '/tipos-de-servico');
    await expect(page.getByRole('heading', { name: 'Tipos de serviço' })).toBeVisible();
    await expect(page.getByText('Conserto de geladeira').first()).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);
    await expectAccessibleSettled(page);

    await page.getByRole('button', { name: 'Novo serviço' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Nome do serviço').fill(name);
    await dialog.getByLabel('Descrição').fill('Limpeza, carga de gás e testes de funcionamento.');
    await dialog.getByLabel('Duração estimada').fill('10');
    await dialog.getByRole('button', { name: 'Cadastrar serviço' }).click();
    await expect(dialog.getByText('Use um número inteiro de 15 a 1440 minutos.')).toBeVisible();
    await expectAccessibleSettled(page);
    await dialog.getByLabel('Duração estimada').fill('90');
    await dialog.getByRole('button', { name: 'Cadastrar serviço' }).click();
    await closeToast(page, `Serviço ${name} cadastrado.`);
    const row = page.getByRole('listitem').filter({ hasText: name });
    await expect(row.getByText('Duração estimada: 1h30')).toBeVisible();

    await page.getByRole('button', { name: `Editar ${name}` }).click();
    await dialog.getByLabel('Nome do serviço').fill(edited);
    await dialog.getByLabel('Duração estimada').fill('120');
    await dialog.getByRole('button', { name: 'Salvar alterações' }).click();
    await expect(page.getByText(`Serviço ${edited} atualizado.`)).toBeVisible();
    const editedRow = page.getByRole('listitem').filter({ hasText: edited });
    await expect(editedRow.getByText('Duração estimada: 2h')).toBeVisible();

    await page.getByRole('button', { name: `Desativar ${edited}` }).click();
    await expect(page.getByText(`Serviço ${edited} desativado.`)).toBeVisible();
    await expect(editedRow.getByText('Inativo')).toBeVisible();
    await expectAccessibleSettled(page);

    // Inactive types leave the public catalog of services.
    await open(page, '/servicos');
    await expect(page.getByRole('heading', { name: 'Conserto de geladeira' })).toBeVisible();
    await expect(page.getByRole('heading', { name: edited })).toHaveCount(0);

    await open(page, '/tipos-de-servico');
    await page.getByRole('button', { name: `Ativar ${edited}` }).click();
    await expect(page.getByText(`Serviço ${edited} ativado.`)).toBeVisible();
    await open(page, '/servicos');
    await expect(page.getByRole('heading', { name: edited })).toBeVisible();

    // Never used by a request or quote, so it is deleted for good.
    await open(page, '/tipos-de-servico');
    await page.getByRole('button', { name: `Excluir ${edited}` }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Excluir serviço' }).click();
    await expect(page.getByText(`Serviço ${edited} excluído.`)).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: edited })).toHaveCount(0);
    leftover = undefined;
  });

  test('o gerente não abre a página de tipos de serviço', async ({ page }) => {
    await signIn(page, 'gerente@castro.dev', /\/painel/);
    await expect(page.getByRole('link', { name: 'Tipos de serviço' })).toHaveCount(0);
    await open(page, '/tipos-de-servico');
    await expect(page.getByText('Esta tela não faz parte do seu acesso')).toBeVisible();
  });
});
