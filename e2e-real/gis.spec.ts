import { test, expect } from '@playwright/test';
import { aceptarAviso } from '../e2e/avisos';

const { INATRACE_USUARIO: usuario = '', INATRACE_CLAVE: clave = '', INATRACE_GIS_CODIGO: codigo = '' } = process.env;

/** Necesita el GIS encendido en el backend (ARCGIS_ENABLED) y un código de productor que tenga parcelas en él. */
test('trae una parcela del GIS, la guarda con su código y, con GeoID, ofrece Whisp', async ({ page }) => {
  test.skip(!codigo, 'sin INATRACE_GIS_CODIGO');
  test.setTimeout(120_000);
  await page.goto('/v2/ingreso');
  await page.getByLabel('Correo electrónico').fill(usuario);
  await page.getByLabel('Contraseña').fill(clave);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: /^Hola/ })).toBeVisible();

  await page.goto('/v2/productores/nuevo');
  await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Prueba');
  await page.getByRole('textbox', { name: /^Apellido/ }).fill('GIS ' + Date.now());
  await page.getByText('Mujer', { exact: true }).click();
  await page.getByRole('textbox', { name: /^ID en la empresa/ }).fill(codigo);
  await page.getByRole('combobox', { name: /^País/ }).selectOption({ label: 'Guatemala' });
  await page.getByRole('textbox', { name: /^Ciudad o municipio/ }).fill('Huehuetenango');
  await page.getByRole('textbox', { name: /^Departamento o estado/ }).fill('Huehuetenango');

  await page.getByRole('button', { name: 'Traer del GIS' }).click();
  const ventana = page.getByRole('dialog', { name: 'Traer parcelas del GIS' });
  const primera = ventana.getByRole('checkbox').first();
  await primera.check();
  await ventana.getByRole('button', { name: 'Traer 1 parcela' }).click();
  // Con un solo cultivo en la empresa ya viene elegido y la parcela queda cerrada.
  const cultivo = page.getByRole('combobox', { name: /^Cultivo/ });
  if (await cultivo.isVisible()) await cultivo.selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page).toHaveURL(/\/v2\/productores\/\d+$/);

  try {
    await page.reload();
    if (process.env.INATRACE_GIS_GEOID) await expect(page.getByRole('link', { name: /en Whisp$/ })).toHaveAttribute('href', /geoId=[^&]+&/);
    // El código del GIS quedó guardado: la misma parcela ya no se ofrece.
    await page.getByRole('button', { name: 'Traer del GIS' }).click();
    await expect(primera).toBeDisabled();
    await page.keyboard.press('Escape');
  } finally {
    await page.goto(page.url());
    await aceptarAviso(page);
    await page.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page).toHaveURL(/\/v2\/productores(\?|$)/);
  }
});
