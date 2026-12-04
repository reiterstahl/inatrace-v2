import { test, expect } from './ayudas';
import type { Page } from '@playwright/test';
import { aceptarAviso } from './avisos';

async function ingresar(page: Page, destino = 'productores') {
  await page.goto('ingreso?volver=' + encodeURIComponent('/' + destino));
  await page.getByLabel('Correo electrónico').fill('demo@inatrace.local');
  await page.getByLabel('Contraseña').fill('demo1234');
  await page.getByRole('button', { name: 'Ingresar' }).click();
}

test.describe('productores (modo simulado)', () => {
  test('lista, búsqueda y orden', async ({ page }) => {
    await ingresar(page);
    await expect(page.getByRole('heading', { level: 1, name: 'Productores' })).toBeVisible();
    await expect(page.getByText('3 productores en Cooperativa Flor de la Sierra')).toBeVisible();
    await page.getByPlaceholder('Buscar productores…').fill('ros');
    await expect(page).toHaveURL(/q=ros/);
    await expect(page.getByRole('link', { name: /Rosa/ }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /María/ })).toHaveCount(0);
    // La búsqueda queda en la URL: al recargar sigue aplicada.
    await page.reload();
    await expect(page.getByPlaceholder('Buscar productores…')).toHaveValue('ros');
  });

  test('ficha: validación y guardado', async ({ page }) => {
    await ingresar(page, 'productores/101');
    await expect(page.getByRole('heading', { level: 1, name: 'María López' })).toBeVisible();
    await expect(page.getByText('Hay cambios sin guardar.')).toHaveCount(0);

    const apellido = page.getByRole('textbox', { name: /^Apellido/ });
    await apellido.fill('');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Revisa los campos marcados antes de guardar.')).toBeVisible();
    await expect(page.getByText('Este campo es obligatorio.').first()).toBeVisible();

    await apellido.fill('López Ajcá');
    await page.getByRole('textbox', { name: 'Teléfono' }).fill('+502 5555 9999');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Cambios guardados.')).toBeVisible();
    await expect(page.getByText('Hay cambios sin guardar.')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'María López Ajcá' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Teléfono' })).toHaveValue('+502 5555 9999');
  });

  test('la dirección cambia según el país', async ({ page }) => {
    await ingresar(page, 'productores/nuevo');
    const pais = page.getByRole('combobox', { name: /^País/ });
    await pais.selectOption({ label: 'Rwanda' });
    for (const c of ['Aldea', 'Celda', 'Sector']) await expect(page.getByRole('textbox', { name: new RegExp('^' + c) })).toBeVisible();
    await pais.selectOption({ label: 'Honduras' });
    await expect(page.getByRole('textbox', { name: /^Municipio/ })).toBeVisible();
    await pais.selectOption({ label: 'Guatemala' });
    await expect(page.getByRole('textbox', { name: /^Ciudad o municipio/ })).toBeVisible();
  });

  test('crear, ver en la lista y borrar', async ({ page }) => {
    await ingresar(page, 'productores/nuevo');
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Juana');
    await page.getByRole('textbox', { name: /^Apellido/ }).fill('Tzul');
    await page.getByText('Mujer', { exact: true }).click();
    await page.getByRole('combobox', { name: /^País/ }).selectOption({ label: 'Guatemala' });
    await page.getByRole('textbox', { name: /^Ciudad o municipio/ }).fill('Totonicapán');
    await page.getByRole('textbox', { name: /^Departamento o estado/ }).fill('Totonicapán');
    await page.getByRole('combobox', { name: 'Agregar cultivo' }).selectOption({ label: 'Cacao' });
    await page.getByRole('textbox', { name: 'Superficie cultivada total' }).fill('1,25');
    // Con lista de sugerencias (datalist), el campo de unidad es un combobox.
    await page.getByRole('combobox', { name: 'Unidad de superficie' }).fill('ha');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/v2\/productores\/\d+$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Juana Tzul' })).toBeVisible();

    await page.getByRole('link', { name: 'Productores' }).first().click();
    await expect(page.getByText('4 productores en Cooperativa Flor de la Sierra')).toBeVisible();
    await page.getByRole('link', { name: /Juana/ }).first().click();
    await aceptarAviso(page);
    await page.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.getByText('3 productores en Cooperativa Flor de la Sierra')).toBeVisible();
  });

  test('vista de mapa', async ({ page }) => {
    await ingresar(page, 'productores');
    await page.getByRole('button', { name: 'Mapa' }).click();
    await expect(page).toHaveURL(/vista=mapa/);
    await expect(page.getByRole('img', { name: 'Parcelas de la empresa' })).toBeAttached();
    await expect(page.getByText('2 parcelas con polígono.', { exact: false })).toBeVisible();
  });

  test('recolectores: lista, ficha sin finca ni parcelas, crear y borrar', async ({ page }) => {
    await ingresar(page, 'productores/recolectores');
    await expect(page.getByRole('link', { name: 'Recolectores' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('listitem', { name: 'Julio Tzul' })).toBeVisible();
    // Los productores no aparecen entre los recolectores.
    await expect(page.getByText('1 recolector de', { exact: false })).toBeVisible();

    await page.getByRole('link', { name: 'Nuevo recolector' }).click();
    await expect(page.getByRole('heading', { name: 'Parcelas' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Finca' })).toHaveCount(0);
    await expect(page.getByText('Recolecta para', { exact: false })).toBeVisible();
    await page.getByRole('textbox', { name: 'Nombre', exact: true }).fill('Marcos');
    await page.getByRole('textbox', { name: /^Apellido/ }).fill('Ixcoy');
    await page.getByText('Hombre', { exact: true }).click();
    await page.getByRole('combobox', { name: /^País/ }).selectOption({ label: 'Guatemala' });
    await page.getByRole('textbox', { name: /^Ciudad o municipio/ }).fill('Chiantla');
    await page.getByRole('textbox', { name: /^Departamento o estado/ }).fill('Huehuetenango');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/v2\/productores\/recolectores\/\d+$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Marcos Ixcoy' })).toBeVisible();

    await page.getByRole('link', { name: 'Recolectores' }).first().click();
    await expect(page.getByRole('listitem', { name: 'Marcos Ixcoy' })).toBeVisible();
    // Y no se mezcla con los productores.
    await page.getByRole('link', { name: 'Productores', exact: true }).last().click();
    await expect(page.getByText('Marcos', { exact: true })).toHaveCount(0);
    await page.getByRole('link', { name: 'Recolectores' }).first().click();
    await aceptarAviso(page);
    await page.getByRole('button', { name: /^Eliminar a Marcos Ixcoy|^Borrar.*Marcos Ixcoy/ }).click();
    await expect(page.getByText('Se eliminó a Marcos Ixcoy.')).toBeVisible();
  });
});

test.describe('parcelas desde el GIS y consulta en Whisp (modo simulado)', () => {
  test('trae una parcela del GIS, la revisa y la guarda', async ({ page }) => {
    await ingresar(page, 'productores/101');
    await page.getByRole('button', { name: 'Traer del GIS' }).click();
    const ventana = page.getByRole('dialog', { name: 'Traer parcelas del GIS' });
    // Busca sola con el ID que ya tiene el productor.
    await expect(ventana.getByLabel('Código del productor en el GIS')).toHaveValue('FS-001');
    await expect(ventana.getByRole('button', { name: 'Traer 0 parcelas' })).toBeDisabled();
    await ventana.getByRole('checkbox', { name: /La Loma norte/ }).check();
    await ventana.getByRole('button', { name: 'Traer 1 parcela' }).click();
    await expect(ventana).toHaveCount(0);

    await expect(page.getByText('Se agregó 1 parcela de la institución.', { exact: false })).toBeVisible();
    await expect(page.getByRole('textbox', { name: /^Nombre de la parcela/ })).toHaveValue('La Loma norte');
    await page.getByRole('combobox', { name: /^Cultivo/ }).selectOption({ label: 'Café' });
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Cambios guardados.')).toBeVisible();

    // Ya registrada: no se ofrece otra vez.
    await page.reload();
    await page.getByRole('button', { name: 'Traer del GIS' }).click();
    await expect(ventana.getByRole('checkbox', { name: /La Loma norte/ })).toBeDisabled();
    await expect(ventana.getByRole('checkbox', { name: /El Encinal/ })).toBeEnabled();
  });

  test('código sin parcelas, error del servicio y cierre sin cambios', async ({ page }) => {
    await ingresar(page, 'productores/101');
    await page.getByRole('button', { name: 'Traer del GIS' }).click();
    const ventana = page.getByRole('dialog', { name: 'Traer parcelas del GIS' });
    const codigo = ventana.getByLabel('Código del productor en el GIS');
    await codigo.fill('NADA');
    await codigo.press('Enter');
    await expect(ventana.getByText('No hay parcelas para el código «NADA».')).toBeVisible();
    await codigo.fill('ERROR');
    await codigo.press('Enter');
    await expect(ventana.getByText('No se pudo consultar el GIS.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(ventana).toHaveCount(0);
    await expect(page.getByText('Hay cambios sin guardar.')).toHaveCount(0);
  });

  test('sin GIS conectado no se ofrece', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('simulado.gis', 'no'));
    await ingresar(page, 'productores/101');
    await expect(page.getByRole('button', { name: 'Agregar parcela' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Traer del GIS' })).toHaveCount(0);
  });

  test('Whisp se abre aparte y solo para parcelas con GeoID', async ({ page }) => {
    await ingresar(page, 'productores/101');
    const enlace = page.getByRole('link', { name: 'Consultar la parcela La Loma en Whisp' });
    await expect(enlace).toHaveAttribute('href', /^https:\/\/whisp\.earthmap\.org\/\?aoi=WHISP&boundary&geoId=demo-geoid-1001&/);
    await expect(enlace).toHaveAttribute('target', '_blank');
    await page.goto('productores/103');
    await expect(page.getByText('El Mirador').first()).toBeVisible();
    await expect(page.getByRole('link', { name: /en Whisp/ })).toHaveCount(0);
  });
});

test.describe('productor traído del sistema de la institución (modo simulado)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('simulado.institucion', 'si'));
    await ingresar(page, 'productores/nuevo');
  });

  test('busca por código, completa la ficha y la guarda', async ({ page }) => {
    const panel = page.getByRole('region', { name: 'Traer de Coffee Search' });
    await panel.getByLabel('Código de afiliado').fill('AF-0001');
    await panel.getByLabel('Código de afiliado').press('Enter');
    await expect(panel.getByText('AF-0001 · La Libertad, Huehuetenango · 2 parcelas · 1 sin contorno')).toBeVisible();
    await panel.getByRole('button', { name: 'Usar estos datos' }).click();

    await expect(page.getByText('La ficha se completó con los datos de Coffee Search.', { exact: false })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Nombre', exact: true })).toHaveValue('María');
    await expect(page.getByRole('textbox', { name: /^Apellido/ })).toHaveValue('López');
    await expect(page.getByRole('radio', { name: 'Mujer' })).toBeChecked();
    await expect(page.getByRole('combobox', { name: /^País/ })).toHaveValue('90');
    await expect(page.getByRole('textbox', { name: /^Ciudad o municipio/ })).toHaveValue('La Libertad');
    await expect(page.getByText('El Encinal').first()).toBeVisible();
    await expect(page.getByText('La Vega').first()).toBeVisible();
  });

  test('distingue entre no existe, inactivo, ya registrado y falla del servicio', async ({ page }) => {
    const panel = page.getByRole('region', { name: 'Traer de Coffee Search' });
    const codigo = panel.getByLabel('Código de afiliado');
    for (const [valor, texto] of [
      ['NADA', 'No hay un productor con el código «NADA».'],
      ['AF-0002', 'Pedro Ajú figura como inactivo: no se puede traer.'],
      ['ERROR', 'No se pudo consultar Coffee Search.'],
      ['FS-001', 'Rosa Méndez ya está registrado en tu empresa.'],
    ] as const) {
      await codigo.fill(valor);
      await panel.getByRole('button', { name: 'Buscar' }).click();
      await expect(panel.getByText(texto, { exact: false })).toBeVisible();
      await expect(panel.getByRole('button', { name: 'Usar estos datos' })).toHaveCount(0);
    }
    await panel.getByRole('link', { name: 'Abrir su ficha' }).click();
    await expect(page).toHaveURL(/productores\/101$/);
  });
});

test('sin sistema de la institución conectado, el alta no lo ofrece', async ({ page }) => {
  await ingresar(page, 'productores/nuevo');
  await expect(page.getByRole('textbox', { name: /^Apellido/ })).toBeVisible();
  await expect(page.getByText('Código de afiliado')).toHaveCount(0);
});
