import { expect, test } from 'vitest';
import seguridad from '../../deploy/nginx/seguridad.conf?raw';

// Las pruebas de punta a punta corren sin nginx: esto cubre lo que solo se nota en la imagen.
test('la política de seguridad deja cargar las capas del catálogo, pero no scripts ajenos', () => {
  const csp = /Content-Security-Policy "([^"]+)"/.exec(seguridad)![1]!;
  const regla = (n: string) => csp.split(';').map((x) => x.trim().split(' ')).find(([k]) => k === n)!.slice(1);
  expect(regla('connect-src')).toEqual(["'self'", 'https:']);
  expect(regla('script-src')).toEqual(["'self'"]);
});
