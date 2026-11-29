import { defineConfig, devices } from '@playwright/test';
import { sinRecorrido } from './playwright.config';

const BASE = process.env.INATRACE_URL ?? 'http://127.0.0.1:8390';

/**
 * Pruebas contra una instalación REAL en convivencia (proxy + interfaz actual + v2 + backend).
 * No levantan servidor: apuntan a INATRACE_URL. Ver e2e-real/README.md.
 */
export default defineConfig({
  testDir: 'e2e-real',
  workers: 1,
  // Contra un backend real, con avisos que se aceptan en un manejador, 5 s se quedan cortos de vez en
  // cuando (medido: el backend responde en <100 ms, pero la fila tarda de 0,7 a 4,6 s en irse).
  expect: { timeout: 10_000 },
  reporter: 'list',
  use: { baseURL: BASE, storageState: sinRecorrido(new URL(BASE).origin), trace: 'retain-on-failure', locale: 'es-ES' },
  projects: [{ name: 'real', use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] } } }],
});
