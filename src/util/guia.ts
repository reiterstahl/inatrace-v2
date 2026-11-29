import { useCallback, useSyncExternalStore } from 'react';
import { leer, guardar } from './almacen';

/**
 * Modo guiado: el recorrido del primer ingreso y el modo ayuda (puntos «?» en las pantallas).
 *
 * - `ofrecido`: ya se le ofreció el recorrido a esta cuenta (lo haya tomado o no); no vuelve a salir solo.
 * - `ayuda`: el modo ayuda está encendido (se prende y se apaga con el botón de la barra).
 * - `apagado`: la persona lo desactivó del todo desde su perfil: sin botón, sin puntos y sin recorrido.
 *
 * Se guarda por cuenta en este navegador, como el avatar: la v2 no cambia el backend. En un equipo
 * compartido cada persona tiene lo suyo; en otro navegador se ofrece de nuevo.
 */
export type EstadoGuia = { ofrecido: boolean; ayuda: boolean; apagado: boolean };

export const GUIA_INICIAL: EstadoGuia = { ofrecido: false, ayuda: false, apagado: false };

/**
 * Las pruebas automáticas ponen esta clave para que el recorrido no tape las pantallas que prueban
 * (ver playwright.config.ts). No apaga el modo ayuda: solo no lo ofrece al entrar.
 */
export const CLAVE_SIN_RECORRIDO = 'inatrace.pruebas.sin-recorrido';

const claveDe = (cuenta: string) => `inatrace.guia.${cuenta}`;

export function leerGuia(texto: string | null): EstadoGuia {
  if (!texto) return GUIA_INICIAL;
  try {
    const x = JSON.parse(texto) as Partial<Record<keyof EstadoGuia, unknown>>;
    return { ofrecido: x.ofrecido === true, ayuda: x.ayuda === true, apagado: x.apagado === true };
  } catch {
    return GUIA_INICIAL;
  }
}

/** ¿Se abre solo el recorrido al entrar? Solo la primera vez y si no lo apagó. */
export const ofrecerRecorrido = (g: EstadoGuia, sinRecorrido: boolean) => !g.ofrecido && !g.apagado && !sinRecorrido;

const escuchas = new Set<() => void>();
const avisar = () => escuchas.forEach((fn) => fn());
const suscribir = (fn: () => void) => (escuchas.add(fn), () => void escuchas.delete(fn));

/** [estado de la cuenta, cambiar una parte] */
export function useGuia(cuenta: string): [EstadoGuia, (cambio: Partial<EstadoGuia>) => void] {
  // Se compara el texto guardado (estable) y se interpreta después, para no crear objetos en cada lectura.
  const texto = useSyncExternalStore(suscribir, () => leer(claveDe(cuenta)));
  const estado = leerGuia(texto);
  const cambiar = useCallback(
    (cambio: Partial<EstadoGuia>) => {
      guardar(claveDe(cuenta), JSON.stringify({ ...leerGuia(leer(claveDe(cuenta))), ...cambio }));
      avisar();
    },
    [cuenta],
  );
  return [estado, cambiar];
}

export const sinRecorrido = () => leer(CLAVE_SIN_RECORRIDO) === '1';

// ---------- Recorrido abierto a pedido (desde el perfil) ----------
let pedido = 0;
/** Abre el recorrido aunque ya se haya ofrecido («Ver el recorrido otra vez»). */
export function pedirRecorrido() {
  pedido++;
  avisar();
}
export const usePedidoRecorrido = () => useSyncExternalStore(suscribir, () => pedido);

// ---------- Punto de ayuda abierto (uno solo a la vez) ----------
let abierto: string | null = null;
export function abrirPunto(id: string | null) {
  if (abierto === id) return;
  abierto = id;
  avisar();
}
export const puntoAbierto = () => abierto;
export const usePuntoAbierto = () => useSyncExternalStore(suscribir, puntoAbierto);

/**
 * Dónde se abre la ficha de un punto: debajo del punto si entra, si no arriba; nunca fuera de la
 * pantalla a los costados (margen de 12 px).
 */
export function ubicarFicha(
  punto: { top: number; bottom: number; left: number; width: number },
  ficha: { width: number; height: number },
  pantalla: { width: number; height: number },
): { top: number; left: number; arriba: boolean } {
  const margen = 12;
  const separacion = 10;
  const debajo = punto.bottom + separacion;
  const arriba = debajo + ficha.height > pantalla.height - margen && punto.top - separacion - ficha.height >= margen;
  const top = arriba ? punto.top - separacion - ficha.height : debajo;
  const centro = punto.left + punto.width / 2 - ficha.width / 2;
  const left = Math.min(Math.max(margen, centro), Math.max(margen, pantalla.width - margen - ficha.width));
  return { top, left, arriba };
}
