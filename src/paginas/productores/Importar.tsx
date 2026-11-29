import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ApiUserCustomer, ApiUserCustomerImportResponse } from '@/api/gen/types.gen';
import { decidirDuplicado, importarPlanilla, productores } from '@/api/productores';
import { ErrorApi } from '@/api/respuesta';
import { Boton, clasesBoton } from '@/componentes/ui/Boton';
import { Selector } from '@/componentes/ui/Campo';
import { Aviso } from '@/componentes/ui/Estados';
import { Icono } from '@/componentes/ui/Icono';
import { useEmpresaActual } from '@/util/empresa';
import { nombreCompleto } from '@/util/productor';
import { PuntoInfo } from '@/componentes/guia/PuntoInfo';

/** Plantilla según el país de la empresa, igual que la interfaz actual. */
function plantilla(codigoPais: string | undefined, idioma: string) {
  const base = import.meta.env.BASE_URL + 'plantillas/';
  if (codigoPais === 'RW') return base + 'Template_list_of_farmers_Rwanda_en.xlsx';
  if (codigoPais === 'HN') return base + 'Plantilla_listado_de_agricultores_Honduras_es.xlsx';
  return base + (idioma === 'es' ? 'Plantilla_listado_de_agricultores_otros_paises_es.xlsx' : 'Template_list_of_farmers_other_countries_en.xlsx');
}

type Decision = 'agregar' | 'aparte' | 'omitido';

/**
 * Importación de productores desde la plantilla o desde una exportación de KoboToolbox (como la
 * versión 3.0 del original):
 *  - Si alguna hoja de parcelas de Kobo no tiene una columna de geometría reconocible, se pide
 *    elegirla (o marcar que esa hoja no trae parcelas) y se reintenta con el mismo documento.
 *  - Los productores que ya existían no se tocan solos: para cada uno se decide agregarle las
 *    parcelas de la planilla, crearlo aparte u omitirlo.
 */
export function ImportarProductores() {
  const { t, i18n } = useTranslation();
  const empresa = useEmpresaActual();
  const qc = useQueryClient();
  const perfil = useQuery({ ...productores.perfilEmpresa(empresa?.id ?? 0), enabled: !!empresa });
  const [archivo, setArchivo] = useState<File | null>(null);
  const [documento, setDocumento] = useState<number | null>(null);
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState<ApiUserCustomerImportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Elección de columna por hoja de Kobo («índice:nombre» → índice de columna, o -1 sin parcelas).
  const [hojas, setHojas] = useState<Record<string, string>>({});
  const [kobo, setKobo] = useState<string[]>([]);
  const [decisiones, setDecisiones] = useState<Record<number, Decision>>({});
  const [decidiendo, setDecidiendo] = useState<number | null>(null);

  if (!empresa) return <Aviso tono="info">{t('productores.sin_empresa')}</Aviso>;

  function refrescar() {
    void qc.invalidateQueries({ queryKey: ['productores', empresa!.id] });
    void qc.invalidateQueries({ queryKey: ['parcelas', empresa!.id] });
  }

  async function ejecutar(origen: { archivo: File } | { documento: number }, elecciones: string[]) {
    setImportando(true);
    setError(null);
    setResultado(null);
    setDecisiones({});
    try {
      const r = await importarPlanilla(empresa!.id, origen, elecciones);
      setDocumento(r.documento);
      setResultado(r.resultado);
      setKobo(elecciones);
      refrescar();
    } catch (e) {
      // El backend rechaza con 400 un archivo que no es una planilla válida (antes respondía 500).
      const invalido = e instanceof ErrorApi && e.estado === 'INVALID_REQUEST' && /xlsx|spreadsheet/i.test(e.message);
      setError(invalido ? t('productores.importacion.archivo_invalido') : (e as Error).message);
    } finally {
      setImportando(false);
    }
  }

  function importar() {
    if (!archivo) return;
    // Cada importación empieza de cero: sin duplicados, errores ni elecciones de la anterior.
    setDocumento(null);
    setHojas({});
    void ejecutar({ archivo }, []);
  }

  function continuarKobo() {
    if (documento === null) return;
    const elecciones = Object.entries(hojas).map(([clave, columna]) => `${clave.split(':')[0]}:${columna}`);
    void ejecutar({ documento }, elecciones);
  }

  async function decidir(p: ApiUserCustomer, i: number, decision: Decision) {
    if (decision === 'omitido') {
      setDecisiones((d) => ({ ...d, [i]: decision }));
      return;
    }
    if (documento === null) return;
    setDecidiendo(i);
    setError(null);
    try {
      await decidirDuplicado(empresa!.id, documento, p, decision, kobo);
      setDecisiones((d) => ({ ...d, [i]: decision }));
      refrescar();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDecidiendo(null);
    }
  }

  const errores = resultado?.validationErrors ?? [];
  const duplicados = resultado?.duplicates ?? [];
  const pendientesKobo = Object.entries(resultado?.unresolvedKoboSheets ?? {});
  const koboCompleto = pendientesKobo.every(([clave]) => hojas[clave] !== undefined && hojas[clave] !== '');

  return (
    <div className="grid max-w-3xl gap-6">
      <header>
        <Link to="/productores" className="inline-flex items-center gap-1.5 text-sm font-medium text-marca hover:underline">
          <Icono nombre="volver" className="size-4" /> {t('productores.titulo')}
        </Link>
        <div className="flex items-center gap-1">
          <h1 className="mt-2 font-titulo text-3xl font-semibold tracking-tight">{t('productores.importacion.titulo')}</h1>
          <PuntoInfo clave="productores.importar" titulo={t('productores.importacion.titulo')} />
        </div>
        <p className="mt-1 text-tinta-2">{t('productores.importacion.intro')}</p>
      </header>

      <ol className="grid gap-4">
        <li className="rounded-caja border border-linea bg-superficie p-5 shadow-suave">
          <p className="font-semibold">1. {t('productores.importacion.paso_plantilla')}</p>
          <a href={plantilla(perfil.data?.headquarters?.country?.code, i18n.language)} download className={clasesBoton('secundario', true) + ' mt-3'}>
            <Icono nombre="descarga" className="size-4" /> {t('productores.importacion.descargar_plantilla')}
          </a>
        </li>
        <li className="rounded-caja border border-linea bg-superficie p-5 shadow-suave">
          <p className="font-semibold">2. {t('productores.importacion.paso_subir')}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-linea-fuerte px-4 text-sm font-semibold hover:border-marca hover:text-marca">
              <Icono nombre="subir" className="size-4" />
              {archivo ? archivo.name : t('productores.importacion.elegir')}
              <input
                type="file"
                accept=".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setError(f && !/\.xlsx?$/i.test(f.name) ? t('productores.importacion.solo_excel') : null);
                  setArchivo(f && /\.xlsx?$/i.test(f.name) ? f : null);
                }}
              />
            </label>
            <Boton onClick={importar} disabled={!archivo || importando}>
              {importando ? t('productores.importacion.importando') : t('productores.importacion.importar')}
            </Boton>
          </div>
        </li>
      </ol>

      {error && <Aviso tono="mal">{error}</Aviso>}

      {pendientesKobo.length > 0 && (
        <section aria-labelledby="t-kobo" className="grid gap-4 rounded-caja border border-linea bg-superficie p-5 shadow-suave">
          <div>
            <div className="flex items-center gap-1">
              <h2 id="t-kobo" className="font-titulo text-xl font-semibold">{t('productores.importacion.kobo_titulo')}</h2>
              <PuntoInfo clave="productores.importar_kobo" titulo={t('productores.importacion.kobo_titulo')} />
            </div>
            <p className="mt-1 text-sm text-tinta-2">{t('productores.importacion.kobo_texto')}</p>
          </div>
          {pendientesKobo.map(([clave, columnas]) => (
            <Selector
              key={clave}
              etiqueta={t('productores.importacion.kobo_hoja', { hoja: clave.split(':').slice(1).join(':') })}
              value={hojas[clave] ?? ''}
              onChange={(e) => setHojas((h) => ({ ...h, [clave]: e.target.value }))}
            >
              <option value="">{t('stock.elegir')}</option>
              {columnas.map((c, j) => (c && !c.startsWith('_') ? <option key={j} value={j}>{c}</option> : null))}
              <option value="-1">{t('productores.importacion.kobo_sin_parcelas')}</option>
            </Selector>
          ))}
          <Boton className="justify-self-start" onClick={continuarKobo} disabled={!koboCompleto || importando}>
            {importando ? t('productores.importacion.importando') : t('productores.importacion.kobo_continuar')}
          </Boton>
        </section>
      )}

      {resultado && pendientesKobo.length === 0 && errores.length === 0 && (
        <Aviso tono={(resultado.successful ?? 0) > 0 ? 'ok' : 'aviso'} titulo={t('productores.importacion.resultado', { count: resultado.successful ?? 0 })}>
          {duplicados.length > 0 && t('productores.importacion.hay_duplicados', { count: duplicados.length })}
        </Aviso>
      )}

      {errores.length > 0 && (
        <section className="grid gap-3">
          <Aviso tono="mal" titulo={t('productores.importacion.con_errores')}>{t('productores.importacion.con_errores_texto')}</Aviso>
          <div className="overflow-hidden rounded-caja border border-linea bg-superficie">
            <table className="w-full text-left text-sm">
              <thead className="bg-superficie-2 text-tinta-2">
                <tr>
                  <th className="px-4 py-2 font-semibold">{t('productores.importacion.fila')}</th>
                  <th className="px-4 py-2 font-semibold">{t('productores.importacion.celda')}</th>
                  <th className="px-4 py-2 font-semibold">{t('productores.importacion.problema')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linea">
                {errores.flatMap((f) =>
                  (f.columnValidationErrors ?? []).map((c, j) => (
                    <tr key={`${f.rowIndex}-${j}`}>
                      <td className="px-4 py-2 tabular-nums">{f.rowIndex}</td>
                      <td className="px-4 py-2 font-mono">{c.cellAddress}</td>
                      <td className="px-4 py-2">{t(`productores.importacion.errores.${c.errorType ?? 'INVALID_VALUE'}`)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {duplicados.length > 0 && (
        <section className="grid gap-3" aria-labelledby="t-duplicados">
          <div className="flex items-center gap-1">
            <h2 id="t-duplicados" className="font-titulo text-xl font-semibold">{t('productores.importacion.duplicados')}</h2>
            <PuntoInfo clave="productores.importar_duplicados" titulo={t('productores.importacion.duplicados')} />
          </div>
          <p className="text-sm text-tinta-2">{t('productores.importacion.duplicados_texto')}</p>
          <ul className="grid gap-2">
            {duplicados.map((p, i) => {
              const parcelas = p.plots?.length ?? 0;
              const ciudad = p.location?.address?.city?.trim();
              return (
                <li key={i} aria-label={nombreCompleto(p)} className="flex flex-wrap items-center gap-3 rounded-lg border border-linea bg-superficie p-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{nombreCompleto(p)}</p>
                    <p className="text-sm text-tinta-2">
                      {[ciudad ? t('productores.importacion.ciudad', { ciudad }) : t('productores.importacion.sin_ciudad'),
                        parcelas ? t('productores.importacion.parcelas', { count: parcelas }) : t('productores.importacion.sin_parcelas')].join(' · ')}
                    </p>
                  </div>
                  {decisiones[i] ? (
                    <span className={'rounded-full px-2.5 py-1 text-xs font-semibold ' + (decisiones[i] === 'omitido' ? 'bg-superficie-2 text-tinta-3' : 'bg-ok-suave text-ok')}>
                      {t(`productores.importacion.decidido.${decisiones[i]}`)}
                    </span>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <Boton chico variante="fantasma" disabled={decidiendo !== null} onClick={() => void decidir(p, i, 'omitido')}>{t('productores.importacion.omitir')}</Boton>
                      <Boton chico variante="secundario" disabled={decidiendo !== null} onClick={() => void decidir(p, i, 'aparte')}>{t('productores.importacion.crear_aparte')}</Boton>
                      <Boton chico disabled={decidiendo !== null || parcelas === 0} title={parcelas === 0 ? t('productores.importacion.sin_parcelas') : undefined} onClick={() => void decidir(p, i, 'agregar')}>
                        {t('productores.importacion.agregar_parcelas')}
                      </Boton>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
