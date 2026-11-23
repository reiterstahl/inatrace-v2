import { Suspense, lazy, useEffect, useId, useMemo, useRef, useState, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { consultas } from '@/api/consultas';
import { avisar, confirmarSalida } from '@/componentes/ui/Confirmar';
import { Cargando } from '@/componentes/ui/Estados';
import { Icono } from '@/componentes/ui/Icono';
import { useEmpresaActual } from '@/util/empresa';
import type { FormAccion } from '@/util/accion';
import type { FormInstalacion } from '@/util/instalacion';
import { ContextoVentana, type EnVentana } from './enVentana';

/**
 * «＋ Crear…» al final de los selectores de cosas que la persona puede dar de alta (norma de la
 * v2: nunca dejarla encerrada si lo que necesita no está en la lista). Abre el formulario de alta
 * de siempre en una ventana encima; al guardar, la lista se refresca y lo nuevo queda elegido.
 *
 *   const crear = useCrear('instalacion', { alCreado: setInst, disponibles: lista.map((x) => x.id) });
 *   <select onChange={(e) => { if (crear.esCrear(e.target.value)) return; … }}>
 *     …opciones… {crear.opcion}
 *   </select>
 *   {crear.ventana}
 */
export const CREAR = '__crear__';

export type TipoCrear = 'instalacion' | 'accion' | 'cliente' | 'productor' | 'recolector';
export type Preajuste = { instalacion?: Partial<FormInstalacion>; accion?: Partial<FormAccion> };

type PropsFormulario = { preajuste?: Preajuste };
const FORMULARIOS: Record<TipoCrear, ComponentType<PropsFormulario>> = {
  instalacion: lazy(() => import('@/paginas/empresa/Instalacion').then((m) => ({ default: (p: PropsFormulario) => <m.InstalacionNueva preajuste={p.preajuste?.instalacion} /> }))),
  accion: lazy(() => import('@/paginas/empresa/Accion').then((m) => ({ default: (p: PropsFormulario) => <m.AccionNueva preajuste={p.preajuste?.accion} /> }))),
  cliente: lazy(() => import('@/paginas/empresa/Clientes').then((m) => ({ default: m.ClienteNuevo }))),
  productor: lazy(() => import('@/paginas/productores/Ficha').then((m) => ({ default: m.FichaNueva }))),
  recolector: lazy(() => import('@/paginas/productores/Ficha').then((m) => ({ default: m.RecolectorNuevo }))),
};

/** Instalaciones y procesos los da de alta quien administra la empresa; el resto, cualquiera de ella. */
export function usePuedeCrear(tipo: TipoCrear): boolean {
  const empresa = useEmpresaActual();
  const yo = useQuery(consultas.perfil());
  if (!empresa || !yo.data) return false;
  if (tipo === 'instalacion' || tipo === 'accion') return yo.data.role === 'SYSTEM_ADMIN' || (yo.data.companyIdsAdmin ?? []).includes(empresa.id);
  return true;
}

export function useCrear(
  tipo: TipoCrear,
  { alCreado, disponibles, preajuste }: { alCreado: (id: number) => void; disponibles?: (number | undefined)[]; preajuste?: Preajuste },
) {
  const { t } = useTranslation();
  const puede = usePuedeCrear(tipo);
  const [abierta, setAbierta] = useState(false);
  const [creado, setCreado] = useState<number | null>(null);

  // Ya con la lista refrescada: se elige lo nuevo, o se explica por qué no está en esta lista
  // (por ejemplo, una instalación que no es centro de acopio).
  useEffect(() => {
    if (creado === null) return;
    setCreado(null);
    if (!disponibles || disponibles.includes(creado)) alCreado(creado);
    else void avisar(t(`crear.fuera.${tipo}`), t(`crear.creado.${tipo}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creado]);

  const texto = t(`crear.opcion.${tipo}`);
  return {
    puede,
    texto,
    abrir: () => setAbierta(true),
    /** La última opción del selector (nada si no puede crear). */
    opcion: puede ? <option value={CREAR}>{'＋ ' + texto}</option> : null,
    /** Para el onChange del selector: si se eligió «Crear…», abre la ventana y devuelve true. */
    esCrear: (valor: string) => {
      if (valor !== CREAR) return false;
      setAbierta(true);
      return true;
    },
    ventana: abierta ? (
      <VentanaCrear
        tipo={tipo}
        preajuste={preajuste}
        alCerrar={() => setAbierta(false)}
        alCreado={(id) => {
          setAbierta(false);
          setCreado(id);
        }}
      />
    ) : null,
  };
}

function VentanaCrear({ tipo, preajuste, alCerrar, alCreado }: { tipo: TipoCrear; preajuste?: Preajuste; alCerrar: () => void; alCreado: (id: number) => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const idTitulo = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const cambios = useRef(false);
  // Las funciones de afuera cambian en cada render; la ventana usa siempre las últimas.
  const fuera = useRef({ alCerrar, alCreado });
  fuera.current = { alCerrar, alCreado };

  useEffect(() => {
    const d = dialogo.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const contexto = useMemo<EnVentana>(() => {
    const cerrar = async () => {
      if (cambios.current && !(await confirmarSalida(t('crear.salir')))) return;
      fuera.current.alCerrar();
    };
    return {
      alCreado: (id) => {
        cambios.current = false;
        // Todo lo que está a la vista se refresca (las listas de los selectores incluidas) antes de elegir lo nuevo.
        void qc
          .invalidateQueries()
          .then(() => new Promise((r) => setTimeout(r, 0)))
          .then(() => fuera.current.alCreado(id));
      },
      alCancelar: () => void cerrar(),
      marcarCambios: (si) => {
        cambios.current = si;
      },
    };
  }, [qc, t]);

  const Formulario = FORMULARIOS[tipo];
  // En el body: el formulario de alta no queda anidado en el de la página. Y como los eventos de
  // React suben igual por el árbol, el envío se corta acá para que no guarde también el de afuera.
  return createPortal(
    <dialog
      ref={dialogo}
      aria-labelledby={idTitulo}
      className="ventana-modal"
      // Esc pregunta si hay cambios; el clic afuera no cierra (se perdería lo escrito).
      onCancel={(e) => {
        e.preventDefault();
        contexto.alCancelar();
      }}
      onSubmit={(e) => e.stopPropagation()}
      onReset={(e) => e.stopPropagation()}
    >
      <div className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-linea bg-superficie px-5 py-3">
        <h2 id={idTitulo} className="font-titulo text-xl font-semibold">{t(`crear.titulo.${tipo}`)}</h2>
        <button type="button" onClick={contexto.alCancelar} className="rounded-md p-1.5 text-tinta-3 hover:bg-superficie-2 hover:text-tinta" aria-label={t('crear.cerrar')}>
          <Icono nombre="cerrar" className="size-5" />
        </button>
      </div>
      <div className="p-5">
        <ContextoVentana.Provider value={contexto}>
          <Suspense fallback={<Cargando />}>
            <Formulario preajuste={preajuste} />
          </Suspense>
        </ContextoVentana.Provider>
      </div>
    </dialog>,
    document.body,
  );
}
