import React from 'react';
import { Contador, Txt } from '../ui';

/** Las funciones de un auto en filas de 4, juntas por grupo. `grupos`: [título, [{ imagen, texto, nombre, detalle, alerta, cuantos, alTocar }]]. */
export default function Funciones({ grupos }) {
  return (
    <div className="ag-funciones">
      {grupos.map(([titulo, lista]) => lista.length > 0 && (
        <section key={titulo} aria-label={titulo}>
          <Txt v="label" w={700} c="muted" as="h3">{titulo}</Txt>
          <div>{lista.map((f) => (
            <button key={f.imagen} type="button" onClick={f.alTocar} aria-label={[f.nombre || f.texto, f.detalle, f.cuantos > 0 && `${f.cuantos} novedades`].filter(Boolean).join('. ')}>
              <i><img src={`/garage/funciones/${f.imagen}.png`} alt="" loading="lazy" />{f.cuantos > 0 ? <Contador n={f.cuantos} /> : f.alerta && <em className={`es-${f.alerta}`} />}</i>
              <Txt v="overline" w={700} l={2}>{f.texto}</Txt>
              {f.detalle && <Txt v="overline" l={1} c={f.alerta === 'roja' ? 'error' : f.alerta === 'ambar' ? 'warning' : 'muted'}>{f.detalle}</Txt>}
            </button>
          ))}</div>
        </section>
      ))}
    </div>
  );
}
