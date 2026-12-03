import { test, expect } from './ayudas';
import type { Page } from '@playwright/test';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="60"><rect width="240" height="60" fill="#7a3b12"/></svg>';

/** La configuración que escribe el contenedor al arrancar, con la marca de una institución. */
async function conMarca(page: Page, marca: Record<string, string>) {
  await page.route(/\/config\.js$/, (r) => r.fulfill({ contentType: 'application/javascript', body: `window.__INATRACE__ = ${JSON.stringify({ tokenRegistro: 'token', ...marca })};` }));
}

test('el logo de la institución reemplaza al de INATrace en el ingreso y en el portal', async ({ page }) => {
  await conMarca(page, { marcaNombre: 'Institución de prueba', marcaLogo: '/v2/marca/logo.svg' });
  await page.context().route(/\/v2\/marca\/logo\.svg$/, (r) => r.fulfill({ contentType: 'image/svg+xml', body: SVG }));
  await page.goto('ingreso');
  await expect(page.getByRole('img', { name: 'Institución de prueba' }).filter({ visible: true })).toHaveCount(1);
  await page.getByLabel('Correo electrónico').fill('demo@inatrace.local');
  await page.getByLabel('Contraseña').fill('demo1234');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  const logo = page.getByRole('banner').getByRole('img', { name: 'Institución de prueba' });
  await expect(logo).toBeVisible();
  // El encabezado no se ensancha con un logo apaisado.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('si el logo no carga, queda el de INATrace', async ({ page }) => {
  await conMarca(page, { marcaNombre: 'Institución de prueba', marcaLogo: '/v2/marca/no-esta.svg' });
  await page.context().route(/\/v2\/marca\/no-esta\.svg$/, (r) => r.fulfill({ status: 404, body: '' }));
  await page.goto('ingreso');
  await expect(page.getByText('INATrace', { exact: false }).filter({ visible: true }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: 'Institución de prueba' })).toHaveCount(0);
});
