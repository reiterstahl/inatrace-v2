import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import { Boton } from '@/componentes/ui/Boton';

/**
 * Un formulario de alta que se abre desde «＋ Crear…» de un selector vive dentro de una ventana:
 * en vez de navegar al guardar, avisa el id creado; y le cuenta a la ventana si tiene cambios,
 * para preguntar antes de cerrarla.
 */
export type EnVentana = {
  alCreado: (id: number) => void;
  alCancelar: () => void;
  marcarCambios: (si: boolean) => void;
};

export const ContextoVentana = createContext<EnVentana | null>(null);

export const useEnVentana = () => useContext(ContextoVentana);

export function useCambiosEnVentana(sucio: boolean) {
  const v = useEnVentana();
  useEffect(() => {
    v?.marcarCambios(sucio);
  }, [v, sucio]);
}

/**
 * Barra de guardado de las fichas: fija abajo de la pantalla en la página, y al pie de la ventana
 * (con «Cancelar») cuando el formulario se abrió desde un selector.
 */
export function BarraGuardado({ texto, children }: { texto: ReactNode; children: ReactNode }) {
  const { t } = useTranslation();
  const v = useEnVentana();
  return (
    <div className={clsx('z-30 border-t border-linea bg-superficie/95 backdrop-blur', v ? 'sticky bottom-0 -mx-5 -mb-5 mt-2' : 'fixed inset-x-0 bottom-0')}>
      <div className={clsx('flex items-center justify-between gap-3 py-3', v ? 'px-5' : 'mx-auto max-w-6xl px-4 sm:px-6')}>
        {/* En la ventana del celular no hay lugar: quedan los botones. */}
        <p className={clsx('text-sm text-tinta-2', v && 'hidden sm:block')}>{texto}</p>
        <div className="ml-auto flex gap-2">
          {v && (
            <Boton variante="secundario" onClick={v.alCancelar}>
              {t('comun.cancelar')}
            </Boton>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
