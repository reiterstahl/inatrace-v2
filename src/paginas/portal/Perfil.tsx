import { useState, type FormEvent } from 'react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { consultas, useGuardarPerfil } from '@/api/consultas';
import { Boton } from '@/componentes/ui/Boton';
import { Campo, Selector } from '@/componentes/ui/Campo';
import { Aviso } from '@/componentes/ui/Estados';
import { SelectorTema } from '@/componentes/ui/SelectorTema';
import { SelectorAvatar } from '@/componentes/ui/SelectorAvatar';
import { IDIOMAS, aApi, cambiarIdioma, deApi, type Idioma } from '@/i18n';
import { useNavigate } from '@tanstack/react-router';
import { Interruptor } from '@/componentes/ui/Interruptor';
import { useGuiaActual } from '@/componentes/guia/contexto';
import { pedirRecorrido } from '@/util/guia';
import { PuntoInfo } from '@/componentes/guia/PuntoInfo';

export function Perfil() {
  const { t } = useTranslation();
  const { data: yo } = useSuspenseQuery(consultas.perfil());
  const guardar = useGuardarPerfil();
  const guia = useGuiaActual();
  const navegar = useNavigate();
  const [nombre, setNombre] = useState(yo.name ?? '');
  const [apellido, setApellido] = useState(yo.surname ?? '');
  const [idioma, setIdioma] = useState<Idioma>(deApi(yo.language) ?? 'es');
  const cambio = nombre !== (yo.name ?? '') || apellido !== (yo.surname ?? '') || idioma !== (deApi(yo.language) ?? 'es');

  async function enviar(e: FormEvent) {
    e.preventDefault();
    await guardar.mutateAsync({ name: nombre.trim(), surname: apellido.trim(), language: aApi(idioma) });
    cambiarIdioma(idioma);
  }

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-1">
        <h1 className="font-titulo text-3xl font-semibold tracking-tight">{t('perfil.titulo')}</h1>
        <PuntoInfo clave="portal.perfil" titulo={t('perfil.titulo')} />
      </div>

      <form onSubmit={enviar} className="mt-8 grid gap-6 rounded-caja border border-linea bg-superficie p-6 shadow-suave">
        <h2 className="font-semibold">{t('perfil.datos')}</h2>
        {guardar.isSuccess && !cambio && <Aviso tono="ok">{t('comun.guardado')}</Aviso>}
        {guardar.isError && <Aviso tono="mal">{guardar.error.message}</Aviso>}
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo etiqueta={t('perfil.nombre')} value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} autoComplete="given-name" />
          <Campo etiqueta={t('perfil.apellido')} value={apellido} onChange={(e) => setApellido(e.target.value)} maxLength={100} autoComplete="family-name" />
          <Campo etiqueta={t('perfil.correo')} value={yo.email ?? ''} readOnly className="sm:col-span-2" />
          <Selector etiqueta={t('perfil.idioma')} value={idioma} onChange={(e) => setIdioma(e.target.value as Idioma)}>
            {IDIOMAS.map((l) => (
              <option key={l} value={l}>
                {t(`idiomas.${l}`)}
              </option>
            ))}
          </Selector>
          <div className="grid gap-1.5">
            <span className="text-sm font-semibold text-tinta-2">{t('perfil.rol')}</span>
            <p className="flex h-11 items-center gap-2">
              <span className="rounded-full bg-marca-suave px-2.5 py-1 text-sm font-semibold text-marca">{t(`perfil.roles.${yo.role ?? 'USER'}`)}</span>
              {yo.status && <span className="text-sm text-tinta-3">{t(`perfil.estados.${yo.status}`)}</span>}
            </p>
          </div>
        </div>
        <div className="flex justify-end">
          <Boton type="submit" disabled={!cambio || guardar.isPending}>
            {t('comun.guardar')}
          </Boton>
        </div>
      </form>

      <section aria-labelledby="perfil-avatar" className="mt-6 grid gap-5 rounded-caja border border-linea bg-superficie p-6 shadow-suave">
        <div>
          <h2 id="perfil-avatar" className="font-semibold">{t('perfil.avatar.titulo')}</h2>
          <p className="mt-1 text-sm text-tinta-2">{t('perfil.avatar.ayuda')}</p>
        </div>
        <SelectorAvatar cuenta={String(yo.id ?? yo.email ?? '')} />
      </section>

      <section aria-labelledby="perfil-apariencia" className="mt-6 grid gap-5 rounded-caja border border-linea bg-superficie p-6 shadow-suave">
        <div>
          <h2 id="perfil-apariencia" className="font-semibold">{t('perfil.apariencia.titulo')}</h2>
          <p className="mt-1 text-sm text-tinta-2">{t('perfil.apariencia.ayuda')}</p>
        </div>
        <SelectorTema />
      </section>

      {guia && (
        <section aria-labelledby="perfil-guia" className="mt-6 grid gap-5 rounded-caja border border-linea bg-superficie p-6 shadow-suave">
          <div>
            <h2 id="perfil-guia" className="font-semibold">{t('guia.perfil.titulo')}</h2>
            <p className="mt-1 text-sm text-tinta-2">{t('guia.perfil.ayuda')}</p>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="grid gap-0.5">
              <span id="perfil-guia-mostrar" className="font-medium">{t('guia.perfil.mostrar')}</span>
              <span className="text-sm text-tinta-3">{t(guia.estado.apagado ? 'guia.perfil.mostrar_no' : 'guia.perfil.mostrar_si')}</span>
            </span>
            <Interruptor encendido={!guia.estado.apagado} alCambiar={(v) => guia.cambiar(v ? { apagado: false } : { apagado: true, ayuda: false })} etiquetadoPor="perfil-guia-mostrar" />
          </div>
          <div>
            <Boton
              variante="secundario"
              disabled={guia.estado.apagado}
              onClick={async () => {
                await navegar({ to: '/' });
                pedirRecorrido();
              }}
            >
              {t('guia.perfil.ver_recorrido')}
            </Boton>
          </div>
        </section>
      )}
    </div>
  );
}
