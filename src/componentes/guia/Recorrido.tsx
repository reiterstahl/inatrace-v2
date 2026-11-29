import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ubicarFicha } from '@/util/guia';
import { Boton } from '@/componentes/ui/Boton';
import { Icono } from '@/componentes/ui/Icono';
import { Interruptor } from '@/componentes/ui/Interruptor';

/** Partes de la pantalla que recorre, marcadas con data-guia. Las que no están a la vista se saltan. */
const PASOS = ['nav', 'modulos', 'cuenta', 'ayuda'] as const;
type IdPaso = (typeof PASOS)[number];

type Props = {
  nombre: string;
  admin: boolean;
  /** «bienvenida» la primera vez; «pasos» cuando se pide desde el perfil. */
  inicio: 'bienvenida' | 'pasos';
  /** Terminó el recorrido: con el modo ayuda elegido al final. */
  alTerminar: (ayuda: boolean) => void;
  /** No quiso el recorrido (o lo cerró): no se le vuelve a ofrecer solo. */
  alOmitir: () => void;
};

const destino = (id: IdPaso) => document.querySelector<HTMLElement>(`[data-guia="${id}"]`);
const aLaVista = (id: IdPaso) => {
  const r = destino(id)?.getBoundingClientRect();
  return !!r && r.width > 0 && r.height > 0;
};

/**
 * Recorrido del primer ingreso: una bienvenida que se puede aceptar o no, unos pocos pasos que
 * iluminan lo principal (y dicen cómo se llamaba en la interfaz anterior) y, al final, la elección
 * del modo ayuda.
 */
export default function Recorrido({ nombre, admin, inicio, alTerminar, alOmitir }: Props) {
  const { t, i18n } = useTranslation();
  const [fase, setFase] = useState<'bienvenida' | 'pasos' | 'fin'>(inicio);
  const [pasos, setPasos] = useState<IdPaso[]>([]);
  const [n, setN] = useState(0);
  const [ayuda, setAyuda] = useState(true);
  const principal = useRef<HTMLButtonElement>(null);

  function empezar() {
    const hay = PASOS.filter(aLaVista);
    if (hay.length === 0) return setFase('fin');
    setPasos(hay);
    setN(0);
    setFase('pasos');
  }
  useEffect(() => {
    if (inicio === 'pasos') empezar();
  }, []); // solo al abrir

  // El foco va siempre al botón principal de lo que se muestra.
  useEffect(() => {
    principal.current?.focus({ preventScroll: true });
  }, [fase, n]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      if (fase === 'bienvenida') alOmitir();
      else if (fase === 'pasos') setFase('fin');
      else alTerminar(ayuda);
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [fase, ayuda, alOmitir, alTerminar]);

  const paso = fase === 'pasos' ? pasos[n] : undefined;
  const texto = (id: IdPaso, parte: 'texto' | 'antes') => {
    const base = `guia.recorrido.${id}.${parte}`;
    if (admin && i18n.exists(`${base}_admin`)) return t(`${base}_admin`);
    return i18n.exists(base) ? t(base) : null;
  };

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      {paso ? <Foco id={paso} /> : <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" aria-hidden="true" />}

      {fase === 'bienvenida' && (
        <div role="dialog" aria-modal="true" aria-labelledby="guia-bienvenida" className="guia-tarjeta absolute top-1/2 left-1/2 grid w-[min(30rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-linea bg-superficie p-6 text-tinta shadow-alta sm:p-8">
          <span className="grid size-12 place-items-center rounded-xl bg-marca-suave text-marca">
            <Icono nombre="ruta" className="size-6" />
          </span>
          <h2 id="guia-bienvenida" className="font-titulo text-2xl font-semibold tracking-tight sm:text-3xl">
            {t('guia.bienvenida.titulo', { nombre })}
          </h2>
          <p className="leading-relaxed text-tinta-2">{t('guia.bienvenida.texto')}</p>
          <p className="rounded-lg bg-acento-suave px-3 py-2 text-sm">{t('guia.bienvenida.antes')}</p>
          <div className="mt-1 flex flex-wrap justify-end gap-2">
            <Boton variante="secundario" onClick={alOmitir}>{t('guia.bienvenida.ahora_no')}</Boton>
            <Boton ref={principal} onClick={empezar}>{t('guia.bienvenida.mostrar')}</Boton>
          </div>
          <p className="text-xs text-tinta-3">{t('guia.bienvenida.despues')}</p>
        </div>
      )}

      {paso && (
        <Tarjeta id={paso} key={paso}>
          <p className="text-xs font-semibold text-tinta-3">{t('guia.recorrido.paso', { n: n + 1, total: pasos.length })}</p>
          <h2 id="guia-paso" className="font-titulo text-xl font-semibold tracking-tight">{t(`guia.recorrido.${paso}.titulo`)}</h2>
          <p className="text-sm leading-relaxed text-tinta-2">{texto(paso, 'texto')}</p>
          {texto(paso, 'antes') && (
            <p className="rounded-lg bg-acento-suave px-3 py-2 text-sm">
              <strong className="font-semibold">{t('guia.antes')}</strong> {texto(paso, 'antes')}
            </p>
          )}
          <div className="mt-1 flex items-center justify-between gap-2">
            {n === 0 ? (
              <button type="button" onClick={() => setFase('fin')} className="h-11 px-1 text-sm font-medium text-tinta-2 hover:text-tinta">{t('guia.recorrido.saltar')}</button>
            ) : (
              <button type="button" onClick={() => setN(n - 1)} className="h-11 px-1 text-sm font-medium text-tinta-2 hover:text-tinta">{t('guia.recorrido.atras')}</button>
            )}
            <Boton ref={principal} onClick={() => (n + 1 < pasos.length ? setN(n + 1) : setFase('fin'))}>
              {n + 1 < pasos.length ? t('guia.recorrido.siguiente') : t('guia.recorrido.terminar')}
            </Boton>
          </div>
        </Tarjeta>
      )}

      {fase === 'fin' && (
        <div role="dialog" aria-modal="true" aria-labelledby="guia-fin" className="guia-tarjeta absolute top-1/2 left-1/2 grid w-[min(30rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-2xl border border-linea bg-superficie p-6 text-tinta shadow-alta sm:p-8">
          <h2 id="guia-fin" className="font-titulo text-2xl font-semibold tracking-tight">{t('guia.fin.titulo')}</h2>
          <p className="leading-relaxed text-tinta-2">{t('guia.fin.texto')}</p>
          <div className="flex items-center justify-between gap-4 rounded-xl border border-linea p-4">
            <span className="grid gap-0.5">
              <span id="guia-interruptor" className="font-semibold">{t('guia.fin.activar')}</span>
              <span className="text-sm text-tinta-3">{t('guia.fin.activar_ayuda')}</span>
            </span>
            <Interruptor encendido={ayuda} alCambiar={setAyuda} etiquetadoPor="guia-interruptor" />
          </div>
          <div className="flex justify-end">
            <Boton ref={principal} onClick={() => alTerminar(ayuda)}>{t('guia.fin.empezar')}</Boton>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/** Sigue la caja de un elemento mientras la pantalla se mueve o cambia de tamaño. */
function useCaja(id: IdPaso) {
  const [caja, setCaja] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    destino(id)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    let cuadro = 0;
    let previa = '';
    const medir = () => {
      const r = destino(id)?.getBoundingClientRect();
      const clave = r ? `${r.top}|${r.left}|${r.width}|${r.height}` : '';
      if (clave !== previa) {
        previa = clave;
        setCaja(r ?? null);
      }
      cuadro = requestAnimationFrame(medir);
    };
    medir();
    return () => cancelAnimationFrame(cuadro);
  }, [id]);
  return caja;
}

/** Ilumina la parte del paso y atenúa el resto (la sombra enorme hace de velo). */
function Foco({ id }: { id: IdPaso }) {
  const caja = useCaja(id);
  if (!caja) return <div className="absolute inset-0 bg-black/55" aria-hidden="true" />;
  const m = 6;
  return (
    <div
      aria-hidden="true"
      className="guia-foco pointer-events-none absolute rounded-xl"
      style={{ top: caja.top - m, left: caja.left - m, width: caja.width + 2 * m, height: caja.height + 2 * m }}
    />
  );
}

function Tarjeta({ id, children }: { id: IdPaso; children: React.ReactNode }) {
  const caja = useCaja(id);
  const ref = useRef<HTMLDivElement>(null);
  const [lugar, setLugar] = useState<{ top: number; left: number } | null>(null);
  const celular = typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches;

  useLayoutEffect(() => {
    if (celular || !caja || !ref.current) return;
    const { top, left } = ubicarFicha(caja, { width: ref.current.offsetWidth, height: ref.current.offsetHeight }, { width: window.innerWidth, height: window.innerHeight });
    setLugar((v) => (v && v.top === top && v.left === left ? v : { top, left }));
  }, [caja, celular]);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="guia-paso"
      style={celular ? undefined : { top: lugar?.top ?? 0, left: lugar?.left ?? 0, visibility: lugar ? 'visible' : 'hidden' }}
      className={
        'guia-tarjeta absolute grid gap-2.5 rounded-2xl border border-linea bg-superficie p-5 text-tinta shadow-alta ' +
        (celular ? 'inset-x-3 bottom-3' : 'w-[22rem]')
      }
    >
      {children}
    </div>
  );
}
