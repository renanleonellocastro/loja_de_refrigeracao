import { expect, test, type Page } from '@playwright/test';
import { expectAccessibleSettled } from '../support/a11y.js';
import { newCustomer } from '../support/api.js';
import { FRIDGE_REPAIR, serviceTypeId } from '../support/flows.js';
import { signIn } from '../support/session.js';
import { open } from '../support/viewport.js';

// The booking and quote drafts keep the chosen photos on this device (IndexedDB) across a reload.

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function pickPhoto(page: Page, name: string): Promise<void> {
  await page
    .locator('input[type="file"][multiple]')
    .setInputFiles({ name, mimeType: 'image/png', buffer: PIXEL });
  await expect(page.getByText('1 de 6 fotos')).toBeVisible();
}

/**
 * Reloads the form until the draft comes back with its photo: the photo is written to IndexedDB right after it
 * is picked, so the first reload may arrive a moment too early.
 */
async function reloadUntilPhotoIsBack(
  page: Page,
  path: string,
  toPhotoStep: () => Promise<void>,
): Promise<void> {
  await expect(async () => {
    await open(page, path);
    await expect(page.getByTestId('draft-restored')).toBeVisible({ timeout: 2_000 });
    await toPhotoStep();
    await expect(page.getByText('1 de 6 fotos')).toBeVisible({ timeout: 2_000 });
  }).toPass();
}

test.describe('fotos no rascunho', () => {
  test('o pedido de orçamento volta com a foto depois de recarregar e o rascunho some ao enviar', async ({
    page,
    request,
  }, testInfo) => {
    test.slow();
    const customer = await newCustomer(request, testInfo, `Fotos ${testInfo.project.name} ${Date.now()}`);
    const path = `/orcamento?servico=${await serviceTypeId(request, FRIDGE_REPAIR)}`;
    const title = page.getByTestId('step-title');
    const toDescription = async () => {
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(title).toHaveText('O que você precisa?');
    };
    await signIn(page, customer.email);
    await open(page, path);
    await toDescription();
    await page.getByLabel('Descrição').fill('Geladeira fazendo barulho alto à noite.');
    await pickPhoto(page, 'barulho.png');

    await reloadUntilPhotoIsBack(page, path, toDescription);
    await expect(page.getByRole('img', { name: /Foto 1/ })).toBeVisible();
    await expect(page.getByLabel('Descrição')).toHaveValue('Geladeira fazendo barulho alto à noite.');
    await expectAccessibleSettled(page);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await expect(title).toHaveText('Confira e peça');
    const photos = page.waitForResponse((response) => /\/quotes\/\d+\/photos$/.test(response.url()));
    await page.getByRole('button', { name: 'Pedir orçamento' }).click();
    expect((await photos).status()).toBe(201);
    await expect(page.getByRole('heading', { name: 'Pronto! Pedido de orçamento enviado.' })).toBeVisible();

    await open(page, path);
    await toDescription();
    await expect(page.getByText('0 de 6 fotos')).toBeVisible();
    await expect(page.getByTestId('draft-restored')).toHaveCount(0);
  });

  test('descartar o rascunho do agendamento tira a foto e os dados', async ({ page, request }, testInfo) => {
    const customer = await newCustomer(request, testInfo, `Descartar ${testInfo.project.name} ${Date.now()}`);
    const path = `/agendar?servico=${await serviceTypeId(request, FRIDGE_REPAIR)}`;
    const title = page.getByTestId('step-title');
    const toAppliance = async () => {
      await page.getByRole('button', { name: 'Continuar' }).click();
      await expect(title).toHaveText('Qual é o aparelho e o que ele tem?');
    };
    await signIn(page, customer.email);
    await open(page, path);
    await toAppliance();
    await page.getByLabel('Aparelho').fill('Freezer horizontal');
    await pickPhoto(page, 'etiqueta.png');

    await reloadUntilPhotoIsBack(page, path, toAppliance);
    await expectAccessibleSettled(page);
    await page.getByRole('button', { name: 'Descartar rascunho' }).click();
    await expect(page.getByTestId('draft-restored')).toHaveCount(0);
    await expect(title).toHaveText('Qual serviço você precisa?');
    await toAppliance();
    await expect(page.getByLabel('Aparelho')).toHaveValue('');
    await expect(page.getByText('0 de 6 fotos')).toBeVisible();

    await open(page, path);
    await expect(page.getByTestId('draft-restored')).toHaveCount(0);
  });
});
