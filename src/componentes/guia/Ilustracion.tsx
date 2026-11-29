/**
 * Animaciones cortas de las fichas de ayuda: solo CSS (estilos en app.css, clases guia-*), nada de
 * GIF ni video, para no sumar peso. Con «reducir movimiento» quedan quietas en su último cuadro.
 */
export type Ilustracion = 'pestanas' | 'formulario' | 'importar' | 'mapa';

export function Ilustracion({ tipo }: { tipo: Ilustracion }) {
  return (
    <div aria-hidden="true" className="guia-ilus relative h-16 overflow-hidden rounded-lg bg-superficie-2">
      {tipo === 'pestanas' && (
        <div className="absolute inset-x-3 top-5 flex gap-2">
          {[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-16 rounded bg-linea-fuerte" />)}
          <span className="guia-pestana absolute -bottom-2.5 left-0 h-0.5 w-16 rounded bg-marca" />
        </div>
      )}
      {tipo === 'formulario' && (
        <div className="absolute inset-3 grid content-start gap-2">
          <span className="h-2.5 overflow-hidden rounded bg-linea"><span className="guia-llenar block h-full bg-marca/50" /></span>
          <span className="h-2.5 w-2/3 overflow-hidden rounded bg-linea"><span className="guia-llenar block h-full bg-marca/50" /></span>
          <span className="guia-pulsar ml-auto h-3.5 w-14 rounded bg-marca" />
        </div>
      )}
      {tipo === 'importar' && (
        <div className="absolute inset-3 flex items-center gap-3">
          <span className="guia-archivo grid h-10 w-8 shrink-0 place-items-end rounded border-2 border-marca bg-superficie pb-1">
            <span className="mx-auto h-1 w-4 rounded bg-marca" />
          </span>
          <span className="grid flex-1 gap-1.5">
            {[0, 1, 2].map((i) => <span key={i} className="guia-fila h-2 rounded bg-linea-fuerte" style={{ animationDelay: `${0.4 + i * 0.25}s` }} />)}
          </span>
        </div>
      )}
      {tipo === 'mapa' && (
        <div className="absolute inset-0 bg-[linear-gradient(var(--linea)_1px,transparent_1px),linear-gradient(90deg,var(--linea)_1px,transparent_1px)] bg-[size:16px_16px]">
          <svg viewBox="0 0 120 64" className="absolute inset-0 h-full w-full">
            <polygon points="30,48 52,14 86,22 92,50" pathLength={100} className="guia-parcela fill-marca/20 stroke-marca" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </div>
      )}
    </div>
  );
}
