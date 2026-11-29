/** Interruptor de encendido (role=switch), con su etiqueta afuera (aria-labelledby). */
export function Interruptor({ encendido, alCambiar, etiquetadoPor }: { encendido: boolean; alCambiar: (v: boolean) => void; etiquetadoPor: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={encendido}
      aria-labelledby={etiquetadoPor}
      onClick={() => alCambiar(!encendido)}
      className={'relative h-8 w-14 shrink-0 rounded-full transition-colors ' + (encendido ? 'bg-marca' : 'bg-linea-fuerte')}
    >
      <span className={'absolute top-1 left-1 size-6 rounded-full bg-superficie shadow-suave transition-transform ' + (encendido ? 'translate-x-6' : '')} />
    </button>
  );
}
