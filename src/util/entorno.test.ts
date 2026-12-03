import { describe, expect, it } from 'vitest';
import { marcaDe, urlQr } from './entorno';

describe('URL del QR de un lote', () => {
  it('igual que la versión actual: {raíz}/{idioma de la etiqueta}/q-cd/{uuid}/{código}', () => {
    expect(urlQr({ uuid: 'ec8eed8f', language: 'ES' }, '4cc6143a-e209')).toBe(`${window.location.origin}/es/q-cd/ec8eed8f/4cc6143a-e209`);
  });

  it('sin idioma, en inglés (el idioma por defecto de las etiquetas)', () => {
    expect(urlQr({ uuid: 'x' }, 'y')).toBe(`${window.location.origin}/en/q-cd/x/y`);
  });
});

describe('marca de la institución', () => {
  it('sin logo, se usa la de INATrace', () => {
    expect(marcaDe({})).toBeNull();
    expect(marcaDe({ marcaNombre: 'ANACAFÉ', marcaLogo: '' })).toBeNull();
  });

  it('acepta archivos del sitio y https; lo demás se descarta', () => {
    expect(marcaDe({ marcaNombre: ' ANACAFÉ ', marcaLogo: '/v2/marca/logo.svg' })).toEqual({ nombre: 'ANACAFÉ', logo: '/v2/marca/logo.svg', logoOscuro: undefined });
    expect(marcaDe({ marcaLogo: 'https://ejemplo.org/l.png', marcaLogoOscuro: '//otro.org/l.png' })).toEqual({ nombre: 'INATrace', logo: 'https://ejemplo.org/l.png', logoOscuro: undefined });
    for (const malo of ['http://ejemplo.org/l.png', 'javascript:alert(1)', '//ejemplo.org/l.png']) expect(marcaDe({ marcaLogo: malo })).toBeNull();
  });
});
