import { beforeAll, expect, test } from 'vitest';
import i18n from '@/i18n';
import { desenvolver } from './respuesta';

const falla = (http: number, status: string, errorMessage: string) => desenvolver(Promise.resolve({ error: { status, errorMessage }, response: new Response(null, { status: http }) }));
beforeAll(() => i18n.changeLanguage('es'));

test('un cambio simultáneo se explica en el idioma de la interfaz', async () => {
  await expect(falla(409, 'CONFLICT', 'The request could not be completed')).rejects.toMatchObject({ estado: 'CONFLICT', http: 409, message: expect.stringContaining('Otra persona cambió estos datos') });
});

test('lo demás conserva el mensaje del backend', async () => {
  await expect(falla(400, 'VALIDATION_ERROR', 'Required document is missing')).rejects.toMatchObject({ message: 'Required document is missing' });
});
