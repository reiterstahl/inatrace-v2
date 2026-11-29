import { test, expect } from './ayudas';
import type { Page } from '@playwright/test';

// Sin la marca de las pruebas: este archivo prueba justamente el primer ingreso.
test.use({ storageState: { cookies: [], origins: [] } });

async function ingresar(page: Page, destino = '') {
  await page.goto('ingreso?volver=' + encodeURIComponent('/' + destino));
  await page.getByLabel('Correo electrónico').fill('demo@inatrace.local');
  await page.getByLabel('Contraseña').fill('demo1234');
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

const bienvenida = (page: Page) => page.getByRole('dialog', { name: /Esta es la nueva cara de INATrace/ });
const botonAyuda = (page: Page) => page.getByRole('button', { name: 'Modo ayuda', exact: true });

test.describe('modo guiado', () => {
  test('el primer ingreso ofrece el recorrido una sola vez', async ({ page }) => {
    await ingresar(page);
    await expect(bienvenida(page)).toBeVisible();
    await page.getByRole('button', { name: 'Ahora no' }).click();
    await expect(bienvenida(page)).toBeHidden();
    await expect(botonAyuda(page)).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: /Hola/ })).toBeVisible();
    await expect(bienvenida(page)).toBeHidden();
  });

  test('recorrido completo, modo ayuda y sus fichas', async ({ page, isMobile }) => {
    await ingresar(page);
    await page.getByRole('button', { name: 'Mostrarme' }).click();

    // Inicio: menú, módulos, cuenta y el botón de ayuda. Cada paso dice cómo se llamaba antes.
    await expect(page.getByText('Paso 1 de 4')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'Los módulos, siempre arriba' })).toContainText('Mis existencias');
    for (const n of [2, 3, 4]) {
      await page.getByRole('button', { name: 'Siguiente' }).click();
      await expect(page.getByText(`Paso ${n} de 4`)).toBeVisible();
    }
    await page.getByRole('button', { name: 'Atrás' }).click();
    await expect(page.getByText('Paso 3 de 4')).toBeVisible();
    await page.getByRole('button', { name: 'Siguiente' }).click();
    await page.getByRole('button', { name: 'Terminar' }).click();

    const fin = page.getByRole('dialog', { name: /Quieres ayuda mientras trabajas/ });
    await expect(fin.getByRole('switch', { name: 'Activar el modo ayuda' })).toHaveAttribute('aria-checked', 'true');
    await fin.getByRole('button', { name: 'Empezar a trabajar' }).click();
    await expect(fin).toBeHidden();
    await expect(botonAyuda(page)).toHaveAttribute('aria-pressed', 'true');

    // El botón no cambia de tamaño al prenderlo o apagarlo.
    const encendido = await botonAyuda(page).boundingBox();
    await botonAyuda(page).click();
    await expect(botonAyuda(page)).toHaveAttribute('aria-pressed', 'false');
    const apagado = await botonAyuda(page).boundingBox();
    expect(apagado?.width).toBe(encendido?.width);
    await botonAyuda(page).click();

    await page.goto('stock/entregas');
    const punto = page.getByRole('button', { name: 'Ayuda: Registrar entregas' });
    await expect(punto).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ayuda: Todo el stock, en pestañas' })).toBeVisible();

    if (!isMobile) {
      // En la computadora se abre al pasar el mouse y se cierra al irse.
      await punto.hover();
      await expect(page.getByRole('dialog', { name: 'Ayuda' })).toContainText('«+ Añadir entrega»');
      await page.mouse.move(5, 700);
      await expect(page.getByRole('dialog', { name: 'Ayuda' })).toBeHidden();
    }
    // Con un clic (o un toque) queda abierta; Esc la cierra.
    await punto.click();
    const ficha = page.getByRole('dialog', { name: 'Ayuda' });
    await expect(ficha).toContainText('Entrega masiva');
    if (!isMobile) await page.mouse.move(5, 700);
    await expect(ficha).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ficha).toBeHidden();

    // Apagar el modo ayuda quita los puntos.
    await botonAyuda(page).click();
    await expect(punto).toBeHidden();
  });

  test('puntos «i»: explicación de cada pantalla y de cada sección, solo con el modo ayuda', async ({ page }) => {
    await ingresar(page, 'stock/entregas/nueva');
    await page.getByRole('button', { name: 'Ahora no' }).click();
    const titulo = page.getByRole('button', { name: 'Información: Nueva entrega' });
    await expect(titulo).toBeHidden();

    await botonAyuda(page).click();
    await expect(titulo).toBeVisible();
    // Una por sección del formulario (algunas aparecen según la instalación elegida).
    for (const seccion of ['origen', 'cantidad', 'precio', 'comentarios']) {
      await expect(page.locator(`[data-punto-info="stock.entrega_${seccion}"]`)).toBeVisible();
    }

    await titulo.click();
    const ficha = page.getByRole('dialog', { name: 'Información' });
    await expect(ficha).toContainText('peso neto');
    await expect(ficha.locator('strong').first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ficha).toBeHidden();

    // Con listas: la de entregas.
    await page.goto('stock/entregas');
    await page.getByRole('button', { name: 'Información: Entregas' }).click();
    await expect(page.getByRole('dialog', { name: 'Información' }).getByRole('listitem')).toHaveCount(4);
    await page.keyboard.press('Escape');

    await botonAyuda(page).click();
    await expect(page.locator('[data-punto-info]')).toHaveCount(0);
  });

  test('desde el perfil se apaga del todo y se puede ver el recorrido otra vez', async ({ page }) => {
    await ingresar(page, 'perfil');
    await page.getByRole('button', { name: 'Ahora no' }).click();

    const mostrar = page.getByRole('switch', { name: 'Mostrar el modo ayuda' });
    await expect(mostrar).toHaveAttribute('aria-checked', 'true');
    await mostrar.click();
    await expect(mostrar).toHaveAttribute('aria-checked', 'false');
    await expect(botonAyuda(page)).toBeHidden();
    await expect(page.getByRole('button', { name: 'Ver el recorrido otra vez' })).toBeDisabled();

    await mostrar.click();
    await expect(botonAyuda(page)).toBeVisible();
    await page.getByRole('button', { name: 'Ver el recorrido otra vez' }).click();
    await expect(page).toHaveURL(/\/v2\/$/);
    await expect(page.getByText('Paso 1 de 4')).toBeVisible();
    await page.getByRole('button', { name: 'Saltar el recorrido' }).click();
    await page.getByRole('switch', { name: 'Activar el modo ayuda' }).click();
    await page.getByRole('button', { name: 'Empezar a trabajar' }).click();
    await expect(botonAyuda(page)).toHaveAttribute('aria-pressed', 'false');
  });
});
