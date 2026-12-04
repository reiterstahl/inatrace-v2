import { expect, test } from 'vitest';
import { aFormulario } from '@/paginas/productores/esquema';
import { conDatosDeInstitucion, nombreSistema } from './institucion';

const cat = { paises: [{ id: 90, code: 'GT', name: 'Guatemala' }], tiposProducto: [{ id: 1, name: 'Café' }] };
const vacia = () => aFormulario(null, 1);

test('completa la ficha y agrega las parcelas con el contorno abierto', () => {
  const f = conDatosDeInstitucion(
    vacia(),
    {
      affiliateCode: 'AF-1', surname: 'López', gender: 'FEMALE', countryCode: 'GT', state: 'Sololá', city: 'Panajachel',
      plots: [{ externalId: 'UP-1', plotName: 'El Encinal', size: 4.7, unit: 'ha', numberOfPlants: 0, coordinates: [[-91, 15], [-91, 16], [-90, 16], [-91, 15]].map(([longitude, latitude]) => ({ longitude, latitude })) }],
    },
    cat,
  );
  expect(f).toMatchObject({ farmerCompanyInternalId: 'AF-1', surname: 'López', gender: 'FEMALE', pais: 90, dir: { state: 'Sololá', city: 'Panajachel' } });
  expect(f.parcelas).toEqual([{ plotName: 'El Encinal', cropId: 1, numberOfPlants: '0', size: '4.7', unit: 'ha', organicStartOfTransition: '', externalId: 'UP-1', coordenadas: [[-91, 15], [-91, 16], [-90, 16]] }]);
});

test('lo que la institución no informa no borra lo escrito, y una parcela no se repite', () => {
  const antes = { ...vacia(), phone: '555', pais: 90 };
  const c = { affiliateCode: 'AF-1', surname: 'López', plots: [{ externalId: 'UP-1' }] };
  const una = conDatosDeInstitucion(antes, c, cat);
  expect(una).toMatchObject({ phone: '555', pais: 90 });
  expect(conDatosDeInstitucion(una, c, cat).parcelas).toHaveLength(1);
});

test('con varios cultivos no elige por su cuenta', () => {
  const dos = { ...cat, tiposProducto: [...cat.tiposProducto, { id: 2, name: 'Cacao' }] };
  expect(conDatosDeInstitucion(vacia(), { plots: [{ externalId: 'UP-1' }] }, dos).parcelas[0]!.cropId).toBeNull();
});

test('nombre del sistema', () => {
  expect(nombreSistema('coffee-search')).toBe('Coffee Search');
  expect(nombreSistema('otro')).toBeUndefined();
});
