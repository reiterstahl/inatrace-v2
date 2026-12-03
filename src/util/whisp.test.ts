import { expect, test } from 'vitest';
import { urlWhisp } from './whisp';

test('arma la misma dirección que la interfaz anterior', () => {
  expect(urlWhisp('abc123')).toBe(
    'https://whisp.earthmap.org/?aoi=WHISP&boundary&geoId=abc123' +
      '&layers=%7B%22CocoaETH%22%3A%7B%22opacity%22%3A1%7D%2C%22JRCForestMask%22%3A%7B%22opacity%22%3A1%7D%2C%22OilPalmFDAP%22%3A%7B%22opacity%22%3A1%7D%7D' +
      '&map=%7B%22zoom%22%3A15%2C%22mapType%22%3A%22satellite%22%7D' +
      '&scripts=%7B%22WhispSummary%22%3A%7B%22dateRange%22%3A%5Bnull%2Cnull%5D%2C%22threshold%22%3Anull%2C%22extraThreshold%22%3Anull%2C%22multiCriteriaOption%22%3Anull%2C%22multiCriteriaOptionClass%22%3Anull%7D%7D' +
      '&statisticsOpen=true',
  );
});

test('un GeoID raro no puede agregar parámetros', () => {
  expect(new URL(urlWhisp('a&map=x#y')).searchParams.get('geoId')).toBe('a&map=x#y');
});
