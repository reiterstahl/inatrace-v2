import { test, expect } from './ayudas';
import type { Page } from '@playwright/test';

/** Importación de productores como en la 3.0.0-rc.2 del original: hojas de Kobo y decisión por duplicado. */
async function ingresar(page: Page) {
  await page.goto('ingreso?volver=' + encodeURIComponent('/productores/importar'));
  await page.getByLabel('Correo electrónico').fill('demo@inatrace.local');
  await page.getByLabel('Contraseña').fill('demo1234');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Importar productores' })).toBeVisible();
}

const subir = (page: Page, nombre: string) =>
  page.locator('input[type=file]').setInputFiles({ name: nombre, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('PK') });

test.describe('importar productores (modo simulado)', () => {
  test('Kobo: se elige la columna de la hoja de parcelas y la importación sigue con el mismo archivo', async ({ page }) => {
    await ingresar(page);
    await subir(page, 'kobo-export.xlsx');
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    const hojas = page.getByRole('region', { name: 'Elige la columna de las parcelas' });
    await expect(hojas).toBeVisible();
    const hoja = hojas.getByRole('combobox', { name: 'Hoja «parcelas»' });
    // Las columnas de sistema de Kobo (las que empiezan con «_») no se ofrecen.
    await expect(hoja.locator('option')).toHaveText(['Elegir…', 'Polígono de la parcela', 'Nombre de la parcela', 'Esta hoja no trae parcelas']);
    await expect(hojas.getByRole('button', { name: 'Continuar la importación' })).toBeDisabled();
    await hoja.selectOption({ label: 'Polígono de la parcela' });
    await hojas.getByRole('button', { name: 'Continuar la importación' }).click();
    await expect(page.getByText('1 productor importado.')).toBeVisible();
    await expect(hojas).toBeHidden();
  });

  test('duplicados: agregar parcelas al existente, crear aparte u omitir', async ({ page }) => {
    await ingresar(page);
    await subir(page, 'productores.xlsx');
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('Hay 2 posibles duplicados para revisar abajo.')).toBeVisible();
    const rosa = page.getByRole('listitem', { name: 'Rosa Cux' });
    const pedro = page.getByRole('listitem', { name: 'Pedro Ajcá' });
    await expect(rosa).toContainText('Ciudad: Quetzaltenango');
    await expect(rosa).toContainText('1 parcela en la planilla');
    // Sin parcelas en la planilla no hay nada que agregar.
    await expect(pedro.getByRole('button', { name: 'Agregar sus parcelas' })).toBeDisabled();

    await rosa.getByRole('button', { name: 'Agregar sus parcelas' }).click();
    await expect(rosa).toContainText('Parcelas agregadas');
    await pedro.getByRole('button', { name: 'Omitir' }).click();
    await expect(pedro).toContainText('Omitido');
  });

  test('crear aparte deja un productor nuevo con el mismo nombre', async ({ page }) => {
    await ingresar(page);
    await subir(page, 'productores.xlsx');
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    const pedro = page.getByRole('listitem', { name: 'Pedro Ajcá' });
    await pedro.getByRole('button', { name: 'Crear aparte' }).click();
    await expect(pedro).toContainText('Creado aparte');
    await page.goto('productores');
    await expect(page.getByText('4 productores en Cooperativa Flor de la Sierra')).toBeVisible(); // eran 3
  });

  test('un error de geodatos se explica por celda', async ({ page }) => {
    await ingresar(page);
    await subir(page, 'errores.xlsx');
    await page.getByRole('button', { name: 'Importar', exact: true }).click();
    await expect(page.getByText('La planilla tiene errores')).toBeVisible();
    await expect(page.getByRole('row', { name: /AH7/ })).toContainText('Geodatos no válidos');
  });
});
