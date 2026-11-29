import { test, expect } from './ayudas';

/**
 * Ninguna pantalla puede ser más ancha que la ventana: en un celular eso hace que el navegador aleje
 * la página entera. Pasó con tablas anchas cuyos textos ocultos (sr-only, posición absoluta) se salían
 * del contenedor con scroll horizontal.
 */
const PANTALLAS = ['', 'productores', 'stock/entregas', 'stock/todo?inst=11', 'stock/procesamiento', 'stock/procesamiento/nueva?accion=21&inst=11', 'stock/pagos', 'stock/tablero', 'stock/pagos?vista=masivos', 'stock/trazabilidad/310', 'stock/ordenes', 'stock/ordenes?vista=recibidas', 'stock/ordenes/cliente', 'stock/ordenes/812/aprobar', 'stock/pagos/nuevo?orden=812', 'stock/beyco/oferta?lotes=310', 'productos', 'productos/1', 'productos/2', 'productos/nuevo', 'productos/1/vitrina', 'productos/1/empresas', 'productos/1/finales', 'productos/1/conocimiento', 'empresa', 'empresa/usuarios', 'empresa/instalaciones', 'empresa/instalaciones/nueva', 'empresa/instalaciones/11', 'empresa/acciones', 'empresa/acciones/nueva', 'empresa/acciones/21', 'empresa/clientes', 'productores/recolectores', 'productores/recolectores/201', 'productos/1/etiquetas', 'productos/1/etiquetas/11', 'productos/1/etiquetas/11/lotes', 'productos/1/etiquetas/11/opiniones', 'productos/1/etiquetas/11/estadisticas'];

test('ninguna pantalla es más ancha que la ventana', async ({ page }) => {
  test.setTimeout(PANTALLAS.length * 6_000); // recorre todas las pantallas en una sola prueba
  await recorrer(page);
});

// Los puntos «?» e «i» del modo ayuda suman ancho junto a títulos y botones: en el celular tampoco
// pueden desbordar.
test('con el modo ayuda encendido tampoco', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'el ancho justo es el del celular');
  test.setTimeout(PANTALLAS.length * 6_000);
  await page.addInitScript(() => localStorage.setItem('inatrace.guia.7', JSON.stringify({ ofrecido: true, ayuda: true })));
  await recorrer(page);
  await expect(page.locator('[data-punto-info]').first()).toBeVisible();
});

async function recorrer(page: import('@playwright/test').Page) {
  await page.goto('ingreso');
  await page.getByLabel('Correo electrónico').fill('demo@inatrace.local');
  await page.getByLabel('Contraseña').fill('demo1234');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: /^Hola/ })).toBeVisible();
  for (const ruta of PANTALLAS) {
    await page.goto(ruta);
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 }); // primera carga de cada ruta en desarrollo
    await page.waitForLoadState('networkidle');
    const medidas = await page.evaluate(() => ({ ventana: document.documentElement.clientWidth, documento: document.documentElement.scrollWidth, visible: window.innerWidth }));
    expect(medidas.documento, `ancho del documento en /${ruta}`).toBeLessThanOrEqual(medidas.ventana);
    expect(medidas.visible, `zoom de la ventana en /${ruta}`).toBe(medidas.ventana);
  }
}

// La administración tiene una entrada más en la barra.
test('con la administración del sistema tampoco', async ({ page }) => {
  test.setTimeout(120_000); // recorre todas las pantallas de administración
  await page.addInitScript(() => sessionStorage.setItem('simulado.rol', 'SYSTEM_ADMIN'));
  await page.goto('ingreso');
  await page.getByLabel('Correo electrónico').fill('demo@inatrace.local');
  await page.getByLabel('Contraseña').fill('demo1234');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: /^Hola/ })).toBeVisible();
  for (const ruta of ['', 'administracion/empresas', 'administracion/usuarios', 'administracion/usuarios/8', 'administracion/cadenas', 'administracion/cadenas/1', 'administracion/cadenas/nueva', 'administracion/catalogos', 'administracion/catalogos?tipo=tipos-evidencia', 'administracion/monedas', 'administracion/ajustes', 'administracion/catalogos?tipo=capas-mapa', 'administracion/catalogos?tipo=factores', 'empresa']) {
    await page.goto(ruta);
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 15_000 });
    await page.waitForLoadState('networkidle');
    const medidas = await page.evaluate(() => ({ ventana: document.documentElement.clientWidth, documento: document.documentElement.scrollWidth }));
    expect(medidas.documento, `ancho del documento en /${ruta}`).toBeLessThanOrEqual(medidas.ventana);
  }
});

// Las pantallas de cuenta no piden sesión.
test('las pantallas de cuenta tampoco', async ({ page }) => {
  for (const ruta of ['ingreso', 'registro', 'olvide-clave', 'reset-password/codigo-valido', 'confirm-email/codigo-valido']) {
    await page.goto(ruta);
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });
    await page.waitForLoadState('networkidle');
    const medidas = await page.evaluate(() => ({ ventana: document.documentElement.clientWidth, documento: document.documentElement.scrollWidth }));
    expect(medidas.documento, `ancho del documento en /${ruta}`).toBeLessThanOrEqual(medidas.ventana);
  }
});

// La barra de arriba cambia según el ancho (textos, idioma, selector de empresa): ningún ancho intermedio
// puede ensancharla. Pasó entre 640 y 900 px, donde no mira ni el escritorio ni el celular.
for (const rol of ['', 'SYSTEM_ADMIN']) {
  test(`la barra entra en todos los anchos${rol ? ' (administración)' : ''}`, async ({ page }) => {
    if (rol) await page.addInitScript((r) => sessionStorage.setItem('simulado.rol', r), rol);
    await page.goto('ingreso');
    await page.getByLabel('Correo electrónico').fill('demo@inatrace.local');
    await page.getByLabel('Contraseña').fill('demo1234');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByRole('heading', { name: /^Hola/ })).toBeVisible();
    for (const ancho of [1440, 1280, 1024, 900, 768, 700, 640, 600, 390, 360]) {
      await page.setViewportSize({ width: ancho, height: 800 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: `ancho del documento a ${ancho} px` }).toBeLessThanOrEqual(ancho);
      // Solo en el celular el menú puede deslizarse; desde 640 px tiene que verse entero.
      if (ancho >= 640) {
        const menu = await page.getByRole('navigation', { name: 'Principal' }).evaluate((n) => n.scrollWidth - n.clientWidth);
        expect(menu, `menú recortado a ${ancho} px`).toBeLessThanOrEqual(0);
      }
    }
  });
}

// Pantallas 2K/4K sin escalar: todo está en rem y crece en proporción, hasta el doble en 3840 px.
test('en pantallas muy anchas el contenido crece en proporción', async ({ page }) => {
  await page.goto('ingreso');
  const base = async (ancho: number) => {
    await page.setViewportSize({ width: ancho, height: Math.round((ancho * 9) / 16) });
    return page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  };
  expect(await base(1440)).toBe(16);
  expect(await base(1920)).toBe(16);
  expect(await base(2560)).toBeCloseTo(21.33, 1);
  expect(await base(3840)).toBe(32);
  expect(await base(5120)).toBe(32); // tope: el doble
});

// La lista de un <select> la pinta el sistema: en el tema oscuro necesita colores propios.
test('las opciones de las listas se leen en el tema oscuro', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => localStorage.setItem('inatrace.tema', 'oscuro'));
  await page.goto('ingreso');
  const colores = await page.evaluate(() => {
    const s = document.createElement('select');
    s.innerHTML = '<option>a</option>';
    document.body.append(s);
    const o = getComputedStyle(s.options[0]);
    return { fondo: o.backgroundColor, texto: o.color, oscuro: document.documentElement.classList.contains('dark') };
  });
  expect(colores.oscuro).toBe(true);
  expect(colores.fondo).toBe('rgb(26, 30, 27)'); // --superficie del tema oscuro
  expect(colores.texto).toBe('rgb(236, 239, 233)'); // --tinta del tema oscuro
});
