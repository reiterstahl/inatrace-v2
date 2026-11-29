import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import { abrirPunto, puntoAbierto, ubicarFicha, usePuntoAbierto } from '@/util/guia';
import { Icono } from '@/componentes/ui/Icono';
import { useAyudaVisible } from './contexto';
import { Ilustracion } from './Ilustracion';

const CELULAR = '(max-width: 639px)';
const esCelular = () => typeof window !== 'undefined' && window.matchMedia(CELULAR).matches;

type Props = {
  /** Clave de los textos: guia.puntos.<id>.titulo | texto | antes (esta última, si existe). */
  id: string;
  ilustracion?: Ilustracion;
  /** Para ubicarlo sobre lo que explica (el contenedor debe ser `relative`). */
  className?: string;
};

/**
 * Punto «?» del modo ayuda: qué cambió y cómo se llamaba antes. En una computadora la ficha se abre
 * al pasar el mouse y se fija con un clic; en el celular se abre con un toque, como hoja desde abajo.
 * Con el teclado: Enter o espacio, y Esc la cierra. Solo uno abierto a la vez (entre todos los puntos).
 */
export function PuntoAyuda({ id, ilustracion, className }: Props) {
  const { t, i18n } = useTranslation();
  const visible = useAyudaVisible();
  if (!visible) return null;
  const titulo = t(`guia.puntos.${id}.titulo`);
  const antes = i18n.exists(`guia.puntos.${id}.antes`) ? t(`guia.puntos.${id}.antes`) : null;
  return (
    <Punto
      clave={`ayuda:${id}`}
      dato={id}
      etiqueta={t('guia.punto', { tema: titulo })}
      titulo={titulo}
      className={className}
      marca={<span className="guia-punto grid size-5.25 place-items-center rounded-full border-[1.5px] border-superficie bg-guia text-[0.6875rem] font-bold text-sobre-guia shadow-suave">?</span>}
    >
      {ilustracion && <Ilustracion tipo={ilustracion} />}
      <p className="text-sm leading-relaxed text-tinta-2">{t(`guia.puntos.${id}.texto`)}</p>
      {antes && (
        <p className="rounded-lg bg-acento-suave px-3 py-2 text-sm text-tinta">
          <strong className="font-semibold">{t('guia.antes')}</strong> {antes}
        </p>
      )}
    </Punto>
  );
}

type PropsPunto = {
  /** Único entre todos los puntos de la pantalla (uno abierto a la vez). */
  clave: string;
  /** Para las pruebas: data-punto-ayuda o data-punto-info. */
  dato: string;
  info?: boolean;
  etiqueta: string;
  titulo: React.ReactNode;
  marca: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

/** El botón y su ficha, comunes al punto «?» y al punto «i». */
export function Punto({ clave, dato, info, etiqueta, titulo, marca, className, children }: PropsPunto) {
  const { t } = useTranslation();
  const abierto = usePuntoAbierto() === clave;
  const boton = useRef<HTMLButtonElement>(null);
  const ficha = useRef<HTMLDivElement>(null);
  const porMouse = useRef(false);
  const espera = useRef<number | undefined>(undefined);
  const idFicha = useId();

  const cancelar = () => window.clearTimeout(espera.current);
  const cerrarLuego = () => {
    cancelar();
    espera.current = window.setTimeout(() => porMouse.current && abrirPunto(null), 180);
  };

  // Al salir de la pantalla, la ficha se va con el punto.
  useEffect(() => () => {
    cancelar();
    if (puntoAbierto() === clave) abrirPunto(null);
  }, [clave]);

  useEffect(() => {
    if (!abierto) return;
    const afuera = (e: PointerEvent) => {
      const x = e.target as Node;
      if (!boton.current?.contains(x) && !ficha.current?.contains(x)) abrirPunto(null);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        abrirPunto(null);
        boton.current?.focus();
      }
    };
    document.addEventListener('pointerdown', afuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('pointerdown', afuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  return (
    <>
      <button
        ref={boton}
        type="button"
        aria-label={etiqueta}
        aria-expanded={abierto}
        aria-controls={abierto ? idFicha : undefined}
        {...{ [info ? 'data-punto-info' : 'data-punto-ayuda']: dato }}
        onPointerEnter={(e) => {
          // En el celular (hoja desde abajo) solo se abre con un toque.
          if (e.pointerType !== 'mouse' || esCelular()) return;
          cancelar();
          if (!abierto) {
            porMouse.current = true;
            abrirPunto(clave);
          }
        }}
        onPointerLeave={(e) => e.pointerType === 'mouse' && cerrarLuego()}
        onClick={() => {
          cancelar();
          // Abierta por el mouse: el clic la deja fija. Fija o con el dedo: el clic la cierra.
          if (abierto && !porMouse.current) abrirPunto(null);
          else {
            porMouse.current = false;
            abrirPunto(clave);
          }
        }}
        className={clsx('z-10 grid size-11 shrink-0 place-items-center rounded-full', className)}
      >
        {marca}
      </button>
      {abierto && (
        <Ficha refFicha={ficha} ancla={boton} id={idFicha} etiqueta={info ? t('guia.ficha_info') : t('guia.ficha')} onPointerEnter={cancelar} onPointerLeave={(e) => e.pointerType === 'mouse' && cerrarLuego()}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="flex items-center gap-2 pt-1 font-semibold">{titulo}</h2>
            <button type="button" onClick={() => { abrirPunto(null); boton.current?.focus(); }} aria-label={t('guia.cerrar')} className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-tinta-2 hover:bg-superficie-2">
              <Icono nombre="cerrar" className="size-4" />
            </button>
          </div>
          {children}
        </Ficha>
      )}
    </>
  );
}

type PropsFicha = {
  refFicha: React.RefObject<HTMLDivElement | null>;
  ancla: React.RefObject<HTMLButtonElement | null>;
  id: string;
  etiqueta: string;
  children: React.ReactNode;
  onPointerEnter: () => void;
  onPointerLeave: (e: React.PointerEvent) => void;
};

/** La ficha va en el body, con posición fija: así no la corta una barra con desplazamiento. */
function Ficha({ refFicha, ancla, id, etiqueta, children, onPointerEnter, onPointerLeave }: PropsFicha) {
  const [celular] = useState(esCelular);
  const [lugar, setLugar] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (celular) return;
    let cuadro = 0;
    const ubicar = () => {
      const a = ancla.current?.getBoundingClientRect();
      const f = refFicha.current;
      if (!a || !f) return;
      const { top, left } = ubicarFicha(a, { width: f.offsetWidth, height: f.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
      setLugar((v) => (v && v.top === top && v.left === left ? v : { top, left }));
    };
    const pedir = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(ubicar);
    };
    ubicar();
    window.addEventListener('resize', pedir);
    window.addEventListener('scroll', pedir, true);
    return () => {
      cancelAnimationFrame(cuadro);
      window.removeEventListener('resize', pedir);
      window.removeEventListener('scroll', pedir, true);
    };
  }, [celular, ancla, refFicha]);

  if (celular) {
    return createPortal(
      <>
        <div className="fixed inset-0 z-40 bg-black/40" aria-hidden="true" />
        <div ref={refFicha} id={id} role="dialog" aria-label={etiqueta} className="guia-hoja fixed inset-x-0 bottom-0 z-50 grid max-h-[80dvh] gap-3 overflow-y-auto rounded-t-2xl border-t border-linea bg-superficie px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-tinta shadow-alta">
          <span aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-linea-fuerte" />
          {children}
        </div>
      </>,
      document.body,
    );
  }

  return createPortal(
    <div
      ref={refFicha}
      id={id}
      role="dialog"
      aria-label={etiqueta}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      style={{ top: lugar?.top ?? 0, left: lugar?.left ?? 0, visibility: lugar ? 'visible' : 'hidden' }}
      className="guia-ficha fixed z-50 grid max-h-[min(75dvh,34rem)] w-[min(22rem,calc(100vw-1.5rem))] gap-3 overflow-y-auto rounded-caja border border-linea bg-superficie p-4 text-tinta shadow-alta"
    >
      {children}
    </div>,
    document.body,
  );
}
