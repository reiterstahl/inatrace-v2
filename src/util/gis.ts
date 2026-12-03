import type { ApiPlot } from '@/api/gen/types.gen';
import { abrir, type Punto } from './geo';

/** Parcela que ofrece el GIS de la institución, todavía sin registrar en INATrace. */
export type CandidataGis = { codigo: string; nombre: string; coordenadas: Punto[]; yaEsta: boolean };

/** El GIS cierra el contorno repitiendo el primer vértice; INATrace lo guarda abierto. */
export function candidatasGis(parcelas: ApiPlot[], yaTraidas: string[]): CandidataGis[] {
  const traidas = new Set(yaTraidas);
  return parcelas.map((p) => ({
    codigo: p.externalId ?? '',
    nombre: p.plotName ?? '',
    coordenadas: abrir(
      (p.coordinates ?? []).filter((c) => typeof c.latitude === 'number' && typeof c.longitude === 'number').map((c) => [c.longitude!, c.latitude!] as Punto),
    ),
    yaEsta: !!p.externalId && traidas.has(p.externalId),
  }));
}
