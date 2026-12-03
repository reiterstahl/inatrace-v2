import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ApiMapLayer } from '@/api/gen/types.gen';
import { productores } from '@/api/productores';
import { Boton } from '@/componentes/ui/Boton';
import { Campo } from '@/componentes/ui/Campo';
import { Aviso, Cargando } from '@/componentes/ui/Estados';
import { Icono } from '@/componentes/ui/Icono';
import { m2AHectareas, superficieM2 } from '@/util/geo';
import { candidatasGis, type CandidataGis } from '@/util/gis';

const MapaParcelas = lazy(() => import('@/componentes/mapa/MapaParcelas'));

/**
 * Busca las parcelas del productor en el GIS de la institución y deja elegir cuáles traer.
 * No guarda nada: se agregan a la ficha para revisarlas, y al guardar obtienen su GeoID como
 * cualquier otra (igual que la interfaz anterior).
 */
export function ImportarGis({
  empresa,
  codigo,
  yaTraidas,
  capas,
  alTraer,
  alCerrar,
}: {
  empresa: number;
  /** Código del productor en el GIS; se propone el ID que ya tiene en la ficha. */
  codigo: string;
  yaTraidas: string[];
  capas: ApiMapLayer[];
  alTraer: (parcelas: CandidataGis[]) => void;
  alCerrar: () => void;
}) {
  const { t, i18n } = useTranslation();
  const idTitulo = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [texto, setTexto] = useState(codigo.trim());
  const [buscado, setBuscado] = useState(codigo.trim());
  const [elegidas, setElegidas] = useState<Set<number>>(new Set());
  const busqueda = useQuery({ ...productores.parcelasGis(empresa, buscado), enabled: buscado !== '' });
  const lista = useMemo(() => candidatasGis(busqueda.data ?? [], yaTraidas), [busqueda.data, yaTraidas]);
  const enMapa = useMemo(() => lista.map((p, i) => ({ id: i, nombre: p.nombre, coordenadas: p.coordenadas })), [lista]);

  useEffect(() => {
    const d = dialogo.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);
  useEffect(() => setElegidas(new Set()), [busqueda.data]);

  const alternar = (i: number) =>
    setElegidas((antes) => {
      const s = new Set(antes);
      if (!s.delete(i)) s.add(i);
      return s;
    });
  const ha = (p: CandidataGis) => m2AHectareas(superficieM2(p.coordenadas)).toLocaleString(i18n.language, { maximumFractionDigits: 2 });

  // En el body y con el envío cortado: la ventana no queda anidada en el formulario de la ficha.
  return createPortal(
    <dialog
      ref={dialogo}
      aria-labelledby={idTitulo}
      className="ventana-modal"
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      onSubmit={(e) => e.stopPropagation()}
    >
      <div className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-linea bg-superficie px-5 py-3">
        <h2 id={idTitulo} className="font-titulo text-xl font-semibold">{t('productores.gis.titulo')}</h2>
        <button type="button" onClick={alCerrar} className="rounded-md p-1.5 text-tinta-3 hover:bg-superficie-2 hover:text-tinta" aria-label={t('productores.gis.cerrar')}>
          <Icono nombre="cerrar" className="size-5" />
        </button>
      </div>

      <div className="grid gap-5 p-5">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const nuevo = texto.trim();
            if (nuevo === buscado) void busqueda.refetch();
            else setBuscado(nuevo);
          }}
        >
          <Campo etiqueta={t('productores.gis.codigo')} value={texto} onChange={(e) => setTexto(e.target.value)} className="min-w-60 flex-1" autoComplete="off" />
          <Boton type="submit" variante="secundario" disabled={!texto.trim()}>
            <Icono nombre="buscar" className="size-4" /> {t('productores.gis.buscar')}
          </Boton>
        </form>

        {busqueda.isFetching ? (
          <Cargando />
        ) : busqueda.isError ? (
          <Aviso tono="mal" titulo={t('productores.gis.error')}>{busqueda.error.message}</Aviso>
        ) : busqueda.data && lista.length === 0 ? (
          <Aviso tono="info">{t('productores.gis.vacio', { codigo: buscado })}</Aviso>
        ) : lista.length > 0 ? (
          <>
            {enMapa.some((p) => p.coordenadas.length >= 3) && (
              <Suspense fallback={<div className="h-64 animate-pulse rounded-caja bg-superficie-2" />}>
                <MapaParcelas parcelas={enMapa} capas={capas} etiqueta={t('productores.gis.mapa')} className="h-64" />
              </Suspense>
            )}
            <ul className="grid gap-2">
              {lista.map((p, i) => (
                <li key={i}>
                  <label className={'flex items-center gap-3 rounded-lg border border-linea bg-superficie px-4 py-3 ' + (p.yaEsta ? 'opacity-60' : 'cursor-pointer hover:bg-superficie-2')}>
                    <input type="checkbox" className="size-4 accent-marca" checked={elegidas.has(i)} disabled={p.yaEsta} onChange={() => alternar(i)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{p.nombre || t('productores.parcela.sin_nombre')}</span>
                      <span className="block text-sm text-tinta-2">
                        {[p.codigo, p.coordenadas.length >= 3 ? t('productores.parcela.con_poligono', { ha: ha(p) }) : t('productores.parcela.sin_poligono')].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {p.yaEsta && <span className="shrink-0 rounded bg-superficie-2 px-2 py-0.5 text-xs font-semibold text-tinta-2">{t('productores.gis.ya_esta')}</span>}
                  </label>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>

      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-linea bg-superficie px-5 py-3">
        <Boton variante="secundario" onClick={alCerrar}>{t('comun.cancelar')}</Boton>
        <Boton disabled={elegidas.size === 0} onClick={() => alTraer(lista.filter((_, i) => elegidas.has(i)))}>
          {t('productores.gis.traer', { count: elegidas.size })}
        </Boton>
      </div>
    </dialog>,
    document.body,
  );
}
