import { useTranslation } from 'react-i18next';
import clsx from 'clsx';
import { useAyudaVisible } from './contexto';
import { Punto } from './PuntoAyuda';
import { Formato } from './Formato';

type Props = {
  /** Clave del texto: guia.info.<clave>. Sin texto, no se muestra nada. */
  clave: string;
  /** El nombre de la sección, tal como se ve en la pantalla. */
  titulo: React.ReactNode;
  className?: string;
};

/**
 * Punto «i» del modo ayuda: qué es la sección y para qué sirve, solo texto (con negritas y listas).
 * Va junto al título de cada pantalla y de cada sección; aparece y se va con el modo ayuda.
 */
export function PuntoInfo({ clave, titulo, className }: Props) {
  const { t, i18n } = useTranslation();
  const visible = useAyudaVisible();
  if (!visible || !i18n.exists(`guia.info.${clave}`)) return null;
  const nombre = typeof titulo === 'string' ? titulo : t('guia.ficha_info');
  return (
    <Punto
      clave={`info:${clave}`}
      dato={clave}
      info
      etiqueta={t('guia.info_de', { tema: nombre })}
      titulo={titulo}
      className={clsx('-my-2', className)}
      marca={<span className="grid size-4.5 place-items-center rounded-full border-[1.5px] border-marca bg-superficie font-titulo text-[0.6875rem] leading-none font-semibold text-marca italic shadow-suave">i</span>}
    >
      <Formato texto={t(`guia.info.${clave}`)} />
    </Punto>
  );
}
