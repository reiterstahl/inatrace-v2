import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ApiProducerCandidate } from '@/api/gen/types.gen';
import { productores } from '@/api/productores';
import { ErrorApi } from '@/api/respuesta';
import { Boton } from '@/componentes/ui/Boton';
import { Campo } from '@/componentes/ui/Campo';
import { Aviso, Cargando } from '@/componentes/ui/Estados';
import { Icono } from '@/componentes/ui/Icono';
import { conDatosDeInstitucion, nombreSistema } from '@/util/institucion';
import type { Catalogos, FormProductor } from '../esquema';

/**
 * Alta de un productor a partir del sistema de la institución (Coffee Search en ANACAFÉ): se busca
 * por su código y la ficha se completa sola. Solo aparece si la instalación lo tiene conectado.
 */
export function TraerDeInstitucion({ empresa, catalogos, alUsar }: { empresa: number; catalogos: Catalogos; alUsar: (aviso: string) => void }) {
  const { t } = useTranslation();
  const { getValues, setValue } = useFormContext<FormProductor>();
  const estado = useQuery(productores.estadoInstitucion());
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState('');
  const busqueda = useQuery({ ...productores.deInstitucion(empresa, buscado), enabled: buscado !== '' });
  if (!estado.data?.enabled) return null;

  const sistema = nombreSistema(estado.data.source) ?? t('productores.institucion.institucion');
  const buscar = () => {
    const nuevo = texto.trim();
    if (!nuevo) return;
    if (nuevo === buscado) void busqueda.refetch();
    else setBuscado(nuevo);
  };

  function usar(c: ApiProducerCandidate) {
    const antes = getValues();
    const nueva = conDatosDeInstitucion(antes, c, catalogos);
    for (const k of Object.keys(nueva) as (keyof FormProductor)[]) {
      if (nueva[k] !== antes[k]) setValue(k, nueva[k], { shouldDirty: true, shouldValidate: k !== 'parcelas' });
    }
    setTexto('');
    setBuscado('');
    alUsar(t('productores.institucion.usados', { sistema }));
  }

  return (
    <section aria-labelledby="traer-institucion" className="grid gap-4 rounded-caja border border-linea bg-superficie p-5 shadow-suave">
      <div>
        <h2 id="traer-institucion" className="font-titulo text-xl font-semibold">{t('productores.institucion.titulo', { sistema })}</h2>
        <p className="mt-1 text-sm text-tinta-2">{t('productores.institucion.ayuda')}</p>
      </div>
      {/* Sin <form>: va dentro del de la ficha, y Enter no tiene que guardarla. */}
      <div className="flex flex-wrap items-end gap-3">
        <Campo
          etiqueta={t('productores.institucion.codigo')}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            buscar();
          }}
          className="min-w-60 flex-1 sm:max-w-sm"
          maxLength={64}
          autoComplete="off"
        />
        <Boton variante="secundario" onClick={buscar} disabled={!texto.trim()}>
          <Icono nombre="buscar" className="size-4" /> {t('productores.institucion.buscar')}
        </Boton>
      </div>
      {buscado === '' ? null : busqueda.isFetching ? (
        <Cargando className="py-4" />
      ) : busqueda.isError ? (
        <Aviso tono="mal">{t(busqueda.error instanceof ErrorApi && busqueda.error.estado === 'UNAUTHORIZED' ? 'productores.institucion.otra_empresa' : 'productores.institucion.error', { sistema })}</Aviso>
      ) : !busqueda.data ? (
        <Aviso tono="info">{t('productores.institucion.no_existe', { codigo: buscado })}</Aviso>
      ) : (
        <Encontrado c={busqueda.data} alUsar={() => usar(busqueda.data!)} />
      )}
    </section>
  );
}

function Encontrado({ c, alUsar }: { c: ApiProducerCandidate; alUsar: () => void }) {
  const { t } = useTranslation();
  const nombre = [c.name, c.surname].filter(Boolean).join(' ');
  if (c.userCustomerId) {
    return (
      <Aviso tono="info">
        {t('productores.institucion.ya_registrado', { nombre })}{' '}
        <Link to="/productores/$id" params={{ id: String(c.userCustomerId) }} className="font-semibold text-marca underline">{t('productores.institucion.abrir_ficha')}</Link>
      </Aviso>
    );
  }
  if (!c.active) return <Aviso tono="aviso">{t('productores.institucion.inactivo', { nombre })}</Aviso>;
  const parcelas = c.plots ?? [];
  const sinContorno = parcelas.filter((p) => (p.coordinates ?? []).length < 3).length;
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-linea bg-superficie-2 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{nombre}</p>
        <p className="text-sm text-tinta-2">
          {[c.affiliateCode, [c.city, c.state].filter(Boolean).join(', '), t('productores.institucion.parcelas', { count: parcelas.length }), sinContorno > 0 && t('productores.institucion.sin_contorno', { count: sinContorno })].filter(Boolean).join(' · ')}
        </p>
      </div>
      <Boton onClick={alUsar}>{t('productores.institucion.usar')}</Boton>
    </div>
  );
}
