import { describe, expect, it } from 'vitest';
import { GUIA_INICIAL, leerGuia, ofrecerRecorrido, ubicarFicha } from './guia';

describe('estado del modo guiado', () => {
  it('sin nada guardado, o con algo roto, vuelve al inicio', () => {
    expect(leerGuia(null)).toEqual(GUIA_INICIAL);
    expect(leerGuia('{roto')).toEqual(GUIA_INICIAL);
    expect(leerGuia('"texto"')).toEqual(GUIA_INICIAL);
  });

  it('solo acepta verdaderos de verdad', () => {
    expect(leerGuia('{"ofrecido":true,"ayuda":"si","apagado":1}')).toEqual({ ofrecido: true, ayuda: false, apagado: false });
  });

  it('el recorrido se ofrece solo la primera vez, si no lo apagó y fuera de las pruebas', () => {
    expect(ofrecerRecorrido(GUIA_INICIAL, false)).toBe(true);
    expect(ofrecerRecorrido({ ...GUIA_INICIAL, ofrecido: true }, false)).toBe(false);
    expect(ofrecerRecorrido({ ...GUIA_INICIAL, apagado: true }, false)).toBe(false);
    expect(ofrecerRecorrido(GUIA_INICIAL, true)).toBe(false);
  });
});

describe('ubicar la ficha de un punto', () => {
  const pantalla = { width: 1280, height: 800 };
  const ficha = { width: 336, height: 200 };

  it('debajo y centrada cuando entra', () => {
    expect(ubicarFicha({ top: 100, bottom: 144, left: 600, width: 44 }, ficha, pantalla)).toEqual({ top: 154, left: 454, arriba: false });
  });

  it('arriba si abajo no entra', () => {
    const r = ubicarFicha({ top: 700, bottom: 744, left: 600, width: 44 }, ficha, pantalla);
    expect(r.arriba).toBe(true);
    expect(r.top).toBe(490);
  });

  it('nunca fuera de la pantalla a los costados', () => {
    expect(ubicarFicha({ top: 100, bottom: 144, left: 1250, width: 44 }, ficha, pantalla).left).toBe(1280 - 12 - 336);
    expect(ubicarFicha({ top: 100, bottom: 144, left: 0, width: 44 }, ficha, pantalla).left).toBe(12);
  });
});
