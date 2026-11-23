import { test, expect } from './ayudas';
import type { Page } from '@playwright/test';

/**
 * Norma de la v2: los selectores de cosas que se pueden dar de alta terminan en «＋ Crear…»,
 * que abre el formulario de alta en una ventana encima, sin perder lo ya escrito en la página.
 */
async function ingresar(page: Page, destino: string) {
  await page.goto('ingreso?volver=' + encodeURIComponent('/' + destino));
  await page.getByLabel('Correo electrónico').fill('demo@inatrace.local');
  await page.getByLabel('Contraseña').fill('demo1234');
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

test.describe('＋ Crear… en los selectores (modo simulado)', () => {
  test('entrega: instalación y productor nuevos sin salir del formulario', async ({ page }) => {
    await ingresar(page, 'stock/entregas/nueva');
    await expect(page.getByRole('heading', { level: 1, name: 'Nueva entrega' })).toBeVisible();
    await page.getByRole('textbox', { name: /^Peso bruto/ }).fill('321');

    const instalacion = page.getByRole('combobox', { name: /^Instalación/ });
    await instalacion.selectOption({ label: '＋ Crear instalación nueva…' });
    const ventana = page.getByRole('dialog', { name: 'Nueva instalación' });
    await expect(ventana).toBeVisible();
    await expect(instalacion).toHaveValue(''); // «Crear…» no queda elegido
    // Llega marcada como centro de acopio: es lo que esta lista muestra.
    await expect(ventana.getByRole('group', { name: /^¿Es un centro de acopio\?/ }).getByLabel('Sí')).toBeChecked();
    await ventana.getByRole('combobox', { name: 'Tipo de instalación' }).selectOption({ label: 'Bodega' });
    await ventana.getByRole('textbox', { name: 'Nombre en Español' }).fill('Acopio Los Pinos');
    await ventana.getByRole('combobox', { name: 'País' }).selectOption({ label: 'Guatemala' });
    await ventana.getByRole('group', { name: /^¿Se muestra en el mapa público\?/ }).getByLabel('No').check();
    await ventana.getByRole('group', { name: /^¿Vende semiproductos/ }).getByLabel('No').check();
    await ventana.getByRole('combobox', { name: 'Agregar a semiproductos' }).selectOption({ index: 1 });
    await ventana.getByRole('button', { name: 'Agregar a semiproductos' }).click();
    await ventana.getByRole('button', { name: 'Guardar' }).click();

    await expect(ventana).toBeHidden();
    await expect(instalacion.locator('option:checked')).toHaveText('Acopio Los Pinos');
    // La entrega no se envió con el guardado de la ventana, y lo escrito sigue ahí.
    await expect(page.getByRole('heading', { level: 1, name: 'Nueva entrega' })).toBeVisible();
    await expect(page.getByText('Revisa los campos marcados.')).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: /^Peso bruto/ })).toHaveValue('321');

    // El buscador de productores termina en «Registrar…», también con el teclado.
    const buscador = page.getByRole('combobox', { name: /^Productor/ });
    await buscador.fill('nadie se llama así');
    await expect(page.getByRole('listbox')).toContainText('Nadie con ese nombre');
    await buscador.press('ArrowDown');
    await buscador.press('Enter');
    const ficha = page.getByRole('dialog', { name: 'Nuevo productor' });
    await expect(ficha).toBeVisible();
    await ficha.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Juana');
    await ficha.getByRole('textbox', { name: /^Apellido/ }).fill('Tzul');
    await ficha.getByText('Mujer', { exact: true }).click();
    await ficha.getByRole('combobox', { name: /^País/ }).selectOption({ label: 'Guatemala' });
    await ficha.getByRole('textbox', { name: /^Ciudad o municipio/ }).fill('Totonicapán');
    await ficha.getByRole('textbox', { name: /^Departamento o estado/ }).fill('Totonicapán');
    await ficha.getByRole('button', { name: 'Guardar' }).click();

    await expect(ficha).toBeHidden();
    await expect(page.getByRole('button', { name: 'Quitar a Juana Tzul y elegir a otra persona' })).toBeVisible();
    await expect(page).toHaveURL(/stock\/entregas\/nueva/);
  });

  test('pedido de cliente: cliente nuevo, y cerrar con cambios pregunta antes', async ({ page }) => {
    await ingresar(page, 'stock/ordenes/cliente');
    await expect(page.getByRole('heading', { level: 1, name: 'Pedido de cliente' })).toBeVisible();
    const cliente = page.getByRole('combobox', { name: /^Cliente/ });

    // Sin cambios, Esc la cierra directo.
    await cliente.selectOption({ label: '＋ Crear cliente nuevo…' });
    const ventana = page.getByRole('dialog', { name: 'Nuevo cliente' });
    await expect(ventana).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ventana).toBeHidden();

    // Con algo escrito, pregunta; «Seguir editando» no pierde nada.
    await cliente.selectOption({ label: '＋ Crear cliente nuevo…' });
    await ventana.getByRole('textbox', { name: /^Nombre/ }).first().fill('Tostadora Nueva');
    await ventana.getByRole('button', { name: 'Cerrar sin crear' }).click();
    const aviso = page.getByRole('alertdialog');
    await expect(aviso).toContainText('todavía no está guardado');
    await aviso.getByRole('button', { name: 'Seguir editando' }).click();
    await expect(ventana.getByRole('textbox', { name: /^Nombre/ }).first()).toHaveValue('Tostadora Nueva');

    await ventana.getByRole('combobox', { name: /^País/ }).selectOption({ label: 'Guatemala' });
    await ventana.getByRole('button', { name: 'Guardar' }).click();
    await expect(ventana).toBeHidden();
    await expect(cliente.locator('option:checked')).toHaveText('Tostadora Nueva');
  });

  test('nuevo pedido: la plantilla nueva llega como pedido de semiproductos', async ({ page }) => {
    await ingresar(page, 'stock/ordenes/nueva');
    await page.getByRole('combobox', { name: 'Instalación que recibe' }).selectOption({ label: 'Beneficio Flor de la Sierra' });
    const plantilla = page.getByRole('combobox', { name: 'Plantilla del pedido' });
    await plantilla.selectOption({ label: '＋ Crear acción de procesamiento nueva…' });
    const ventana = page.getByRole('dialog', { name: 'Nueva acción de procesamiento' });
    await expect(ventana).toBeVisible();
    await expect(ventana.getByRole('combobox', { name: 'Tipo de acción' })).toHaveValue('SHIPMENT');
    await ventana.getByRole('button', { name: 'Cancelar' }).click();
    await expect(ventana).toBeHidden();
    await expect(plantilla).toHaveValue('');
    await expect(page).toHaveURL(/stock\/ordenes\/nueva/);
  });
});
