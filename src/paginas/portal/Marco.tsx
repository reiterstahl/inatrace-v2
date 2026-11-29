import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useNavigate } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { consultas, useSalir } from '@/api/consultas';
import { Icono, type NombreIcono } from '@/componentes/ui/Icono';
import { Logo } from '@/componentes/ui/Preferencias';
import { enAnterior, hayAnterior } from '@/util/entorno';
import { MenuUsuario } from '@/componentes/MenuUsuario';
import { esAdministracion } from '@/util/administracion';
import { ofrecerRecorrido, sinRecorrido, useGuia, usePedidoRecorrido } from '@/util/guia';
import { GuiaContexto } from '@/componentes/guia/contexto';
import clsx from 'clsx';

// El recorrido se baja solo cuando hace falta (la primera vez o a pedido).
const Recorrido = lazy(() => import('@/componentes/guia/Recorrido'));

const NAV: { to: '/' | '/productores' | '/stock' | '/productos' | '/empresa' | '/administracion'; clave: string; icono: NombreIcono; exacto?: boolean; admin?: true }[] = [
  { to: '/', clave: 'portal.inicio', icono: 'inicio', exacto: true },
  { to: '/productores', clave: 'portal.productores', icono: 'personas' },
  { to: '/stock', clave: 'portal.stock', icono: 'bodega' },
  { to: '/productos', clave: 'portal.productos', icono: 'certificado' },
  { to: '/empresa', clave: 'portal.empresa', icono: 'web' },
  { to: '/administracion', clave: 'portal.administracion', icono: 'lista', admin: true },
];

export function Marco() {
  const { t } = useTranslation();
  const { data: yo } = useSuspenseQuery(consultas.perfil());
  const salir = useSalir();
  const navegar = useNavigate();
  const admin = esAdministracion(yo.role);
  const nombre = [yo.name, yo.surname].filter(Boolean).join(' ') || yo.email || '';
  const cuenta = String(yo.id ?? yo.email ?? '');
  const [guia, cambiarGuia] = useGuia(cuenta);
  const [recorrido, setRecorrido] = useState<null | 'bienvenida' | 'pasos'>(() => (ofrecerRecorrido(guia, sinRecorrido()) ? 'bienvenida' : null));
  const pedido = usePedidoRecorrido();
  const pedidoVisto = useRef(pedido);
  useEffect(() => {
    if (pedido === pedidoVisto.current) return;
    pedidoVisto.current = pedido;
    setRecorrido('pasos');
  }, [pedido]);
  const contextoGuia = useMemo(() => ({ estado: guia, cambiar: cambiarGuia, admin }), [guia.ofrecido, guia.ayuda, guia.apagado, cambiarGuia, admin]);

  async function cerrar() {
    await salir.mutateAsync().catch(() => undefined);
    await navegar({ to: '/ingreso', search: {} });
  }

  return (
    <GuiaContexto value={contextoGuia}>
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-linea bg-superficie/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-1.5 px-3 sm:gap-4 sm:px-6">
          <Link to="/" aria-label="INATrace">
            <Logo compacto />
          </Link>
          {/* En un celular angosto la navegación se desliza en vez de ensanchar la página. */}
          <nav data-guia="nav" className="flex items-center gap-0.5 max-sm:min-w-0 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:shrink-0 sm:gap-1" aria-label="Principal">
            {NAV.filter((n) => !n.admin || admin).map((n) => (
              <Link
                key={n.to}
                to={n.to}
                aria-label={t(n.clave)}
                title={admin ? t(n.clave) : undefined}
                className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-medium text-tinta-2 hover:bg-superficie-2 hover:text-tinta sm:px-3"
                activeProps={{ className: 'bg-marca-suave !text-marca' }}
                activeOptions={{ exact: !!n.exacto }}
              >
                <Icono nombre={n.icono} className="size-4" />
                {/* Con la entrada de la administración no entran los textos de las seis: solo si sobra lugar. */}
                <span className={'hidden whitespace-nowrap ' + (admin ? '2xl:inline' : 'lg:inline')}>{t(n.clave)}</span>
              </Link>
            ))}
            {hayAnterior && (
              <>
              {/* Con la entrada de la administración no entra en el celular: queda en las tarjetas del inicio. */}
              <a href={enAnterior('/home')} aria-label={t('portal.version_actual')} className={(admin ? 'hidden sm:inline-flex' : 'inline-flex') + ' h-9 items-center gap-2 rounded-lg px-2.5 text-sm font-medium text-tinta-3 hover:bg-superficie-2 hover:text-tinta sm:px-3'}>
                <Icono nombre="externo" className="size-4" />
                <span className="hidden whitespace-nowrap 2xl:inline">{t('portal.version_actual')}</span>
              </a>
              </>
            )}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-1">
            {/* Mismo tamaño encendido o apagado: solo cambia el color. Desde el perfil se puede quitar del todo. */}
            {!guia.apagado && (
              <button
                type="button"
                data-guia="ayuda"
                aria-pressed={guia.ayuda}
                aria-label={t('guia.boton')}
                title={t(guia.ayuda ? 'guia.boton_apagar' : 'guia.boton_encender')}
                onClick={() => cambiarGuia({ ayuda: !guia.ayuda })}
                className={clsx(
                  'inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-2 text-sm font-semibold transition-colors lg:px-3.5',
                  guia.ayuda ? 'border-guia bg-guia text-sobre-guia' : 'border-linea-fuerte bg-superficie text-tinta-2 hover:text-tinta',
                )}
              >
                <Icono nombre="ayuda" className="size-[1.1rem]" />
                <span className="hidden whitespace-nowrap lg:inline">{t('guia.boton')}</span>
              </button>
            )}
            {/* Empresa, idioma, tema y perfil viven en el menú del avatar. */}
            <MenuUsuario cuenta={String(yo.id ?? yo.email ?? '')} nombre={nombre} correo={yo.email} alSalir={cerrar} />
            <button type="button" onClick={cerrar} className="grid size-9 place-items-center rounded-lg text-tinta-2 hover:bg-superficie-2" title={t('portal.salir')} aria-label={t('portal.salir')}>
              <Icono nombre="salir" className="size-[1.1rem]" />
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
      {recorrido && !guia.apagado && (
        <Suspense fallback={null}>
          <Recorrido
            nombre={yo.name || nombre}
            admin={admin}
            inicio={recorrido}
            alOmitir={() => {
              cambiarGuia({ ofrecido: true });
              setRecorrido(null);
            }}
            alTerminar={(ayuda) => {
              cambiarGuia({ ofrecido: true, ayuda });
              setRecorrido(null);
            }}
          />
        </Suspense>
      )}
    </div>
    </GuiaContexto>
  );
}
