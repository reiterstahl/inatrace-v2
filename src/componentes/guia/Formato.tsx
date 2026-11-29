import { Fragment, type ReactNode } from 'react';

/**
 * Formato mínimo para los textos de ayuda (vienen de los archivos de traducción, nunca del backend):
 * párrafos separados por una línea en blanco, listas con «- » al principio de la línea y **negritas**.
 * Se arma con elementos de React, sin HTML: no hay nada que sanear.
 */
export function Formato({ texto }: { texto: string }) {
  const bloques = texto.trim().split(/\n\s*\n/);
  return (
    <div className="grid gap-2.5 text-sm leading-relaxed text-tinta-2">
      {bloques.map((b, i) => {
        const lineas = b.split('\n').map((l) => l.trim()).filter(Boolean);
        if (lineas.length > 0 && lineas.every((l) => l.startsWith('- '))) {
          return (
            <ul key={i} className="grid list-disc gap-1 pl-5 marker:text-marca">
              {lineas.map((l, j) => <li key={j}>{negritas(l.slice(2))}</li>)}
            </ul>
          );
        }
        return <p key={i}>{negritas(lineas.join(' '))}</p>;
      })}
    </div>
  );
}

export function negritas(linea: string): ReactNode {
  const partes = linea.split(/\*\*(.+?)\*\*/g);
  return partes.map((p, i) => (i % 2 ? <strong key={i} className="font-semibold text-tinta">{p}</strong> : <Fragment key={i}>{p}</Fragment>));
}
