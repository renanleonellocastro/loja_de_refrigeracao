import { expect, test } from '@playwright/test';
import { expectAccessible } from '../support/a11y.js';
import { hasHorizontalScroll, open } from '../support/viewport.js';

test.describe('RF-36 página inicial', { tag: '@RF-36' }, () => {
  test('mostra a marca, serviços e a loja sem rolagem horizontal @a11y', async ({ page }) => {
    await open(page, '/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Refrigeração Castro');
    await expect(page.getByRole('link', { name: 'Agendar visita' }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Pedir orçamento' }).first()).toBeVisible();
    await expect(page.getByText('Por que a Castro')).toBeVisible();
    await expect(page.getByTestId('open-now')).toBeVisible();
    await expect(page.locator('iframe')).toHaveCount(0);
    expect(await hasHorizontalScroll(page)).toBe(false);
    await expectAccessible(page);
  });

  test('traz dados estruturados, canonical e Open Graph', async ({ page }) => {
    await page.goto('/');
    const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
    const business = jsonLd.map((text) => JSON.parse(text)).find((item) => item['@type'] === 'HVACBusiness');
    expect(business).toMatchObject({
      name: 'Refrigeração Castro',
      address: { addressLocality: 'Mogi Mirim' },
    });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/$/);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /og-image\.png$/);
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');
  });

  test('sitemap e robots', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).toContain('/sobre</loc>');
    const robots = await request.get('/robots.txt');
    expect(await robots.text()).toContain('Disallow: /painel');
  });
});

test.describe('RF-37 páginas institucionais', { tag: '@RF-37' }, () => {
  test('sobre e contato @a11y', async ({ page }) => {
    await open(page, '/sobre');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sobre a loja');
    await expect(page.getByText('três irmãos Castro')).toBeVisible();
    const founders = page.getByRole('img', { name: /Eduardo, Carlos e Marcos Castro/ });
    await founders.scrollIntoViewIfNeeded();
    // The optimized photo really loads (AVIF or WebP from the image service), not only the tag. The first
    // request encodes the AVIF on the fly, which can take several seconds on a busy CI runner.
    await expect
      .poll(() => founders.evaluate((img: HTMLImageElement) => img.naturalWidth), { timeout: 30_000 })
      .toBeGreaterThan(0);
    await expect(page.getByText('os três irmãos que fundaram a loja em 1980')).toBeVisible();
    expect(await hasHorizontalScroll(page)).toBe(false);
    await expectAccessible(page);

    await open(page, '/contato');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contato');
    await expect(page.getByTestId('contact-phone')).toHaveAttribute('href', 'tel:+551938041658');
    await expect(page.getByText('WhatsApp (19) 99764-1658')).toBeVisible();
    // The map hydrates only once it scrolls into view, and a click that lands before that is lost.
    const showMap = page.getByRole('button', { name: 'Mostrar mapa' });
    await showMap.scrollIntoViewIfNeeded();
    await expect(async () => {
      await showMap.click({ timeout: 1000 });
      await expect(page.locator('iframe')).toHaveCount(1, { timeout: 1000 });
    }).toPass();
    expect(await hasHorizontalScroll(page)).toBe(false);
  });
});
