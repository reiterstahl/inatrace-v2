import type { ApiProducerCandidate } from '@/api/gen/types.gen';
import type { Catalogos, FormProductor } from '@/paginas/productores/esquema';
import { abrir, type Punto } from './geo';

/** Nombre visible del sistema de la institución según la fuente que informa el backend. */
const SISTEMAS: Record<string, string> = { 'coffee-search': 'Coffee Search' };
export const nombreSistema = (fuente?: string) => SISTEMAS[fuente ?? ''];

/**
 * Pasa a la ficha lo que trae la institución. Lo que no viene se deja como estaba, así que no
 * borra algo ya escrito. Las parcelas se agregan; las que ya estaban en la ficha no se repiten.
 */
export function conDatosDeInstitucion(f: FormProductor, c: ApiProducerCandidate, cat: Catalogos): FormProductor {
  const o = (nuevo: string | undefined, antes: string) => nuevo || antes;
  const traidas = new Set(f.parcelas.map((p) => p.externalId).filter(Boolean));
  // Con un solo cultivo posible se elige solo.
  const cropId = cat.tiposProducto.length === 1 ? cat.tiposProducto[0]!.id! : null;
  return {
    ...f,
    farmerCompanyInternalId: o(c.affiliateCode, f.farmerCompanyInternalId),
    name: o(c.name, f.name),
    surname: o(c.surname, f.surname),
    gender: c.gender ?? f.gender,
    phone: o(c.phone, f.phone),
    email: o(c.email, f.email),
    pais: cat.paises.find((p) => p.code === c.countryCode)?.id ?? f.pais,
    dir: { ...f.dir, state: o(c.state, f.dir.state), city: o(c.city, f.dir.city), address: o(c.address, f.dir.address) },
    parcelas: [
      ...f.parcelas,
      ...(c.plots ?? [])
        .filter((p) => !p.externalId || !traidas.has(p.externalId))
        .map((p) => ({
          plotName: p.plotName ?? p.externalId ?? '',
          cropId,
          numberOfPlants: p.numberOfPlants == null ? '' : String(p.numberOfPlants),
          size: p.size == null ? '' : String(p.size),
          unit: p.unit ?? '',
          organicStartOfTransition: (p.organicStartOfTransition ?? '').slice(0, 10),
          externalId: p.externalId,
          coordenadas: abrir((p.coordinates ?? []).filter((x) => typeof x.latitude === 'number' && typeof x.longitude === 'number').map((x) => [x.longitude!, x.latitude!] as Punto)),
        })),
    ],
  };
}
