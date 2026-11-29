import { createContext, useContext } from 'react';
import type { EstadoGuia } from '@/util/guia';

export type Guia = {
  estado: EstadoGuia;
  cambiar: (cambio: Partial<EstadoGuia>) => void;
  /** La administración del sistema o regional ve pasos y puntos de más (Administración). */
  admin: boolean;
};

/** Lo da el marco del portal. Fuera del portal (vitrina, acceso) no hay modo guiado. */
export const GuiaContexto = createContext<Guia | null>(null);

export const useGuiaActual = () => useContext(GuiaContexto);

/** ¿Se muestran los puntos «?»? */
export function useAyudaVisible() {
  const g = useGuiaActual();
  return !!g && g.estado.ayuda && !g.estado.apagado;
}
