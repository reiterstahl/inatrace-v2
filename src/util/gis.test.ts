import { expect, test } from 'vitest';
import { candidatasGis } from './gis';

const v = (longitude: number, latitude: number) => ({ longitude, latitude });

test('abre el contorno que el GIS manda cerrado y marca las que ya están', () => {
  const r = candidatasGis(
    [
      { externalId: 'UP-1', plotName: 'El Mirador', coordinates: [v(-91, 15), v(-91.1, 15), v(-91.1, 15.1), v(-91, 15)] },
      { externalId: 'UP-2', plotName: 'La Loma', coordinates: [] },
    ],
    ['UP-2'],
  );
  expect(r[0]).toEqual({ codigo: 'UP-1', nombre: 'El Mirador', coordenadas: [[-91, 15], [-91.1, 15], [-91.1, 15.1]], yaEsta: false });
  expect(r[1]).toMatchObject({ coordenadas: [], yaEsta: true });
});

test('dos parcelas sin código no se confunden con una ya traída', () => {
  expect(candidatasGis([{ plotName: 'A' }, { plotName: 'B' }], ['']).map((x) => x.yaEsta)).toEqual([false, false]);
});
