import React from 'react';
import { useInclinar } from '../vista/Vivo';
import { BadgeCheck, Check, Clock, MapPin, Star } from 'lucide-react';

const nf = new Intl.NumberFormat('es-CL');

/** Tarjeta de tienda o taller destacado del inicio; `accion` es el enlace a su ficha. */
export default function TarjetaDestacada({
  rotulo, foto, iniciales, color, nombre, verificada, calificacion, opiniones, comuna, horario, etiquetas = [], dato, accion,
}) {
  const inclinar = useInclinar(3);
  return (
    <article className="hb-store-card" style={color ? { '--marca': color } : undefined} {...inclinar}>
      <div className="hb-store-top">
        <span className="hb-store-avatar">
          {foto ? <img src={foto} alt="" loading="lazy" /> : <b>{iniciales}</b>}
        </span>
        <span className="hb-store-name">
          {rotulo && <span className="hb-store-tag">{rotulo}</span>}
          <strong title={nombre}>
            <span>{nombre}</span>
            {verificada && <BadgeCheck size={16} aria-label="Tienda verificada" />}
          </strong>
        </span>
      </div>
      {opiniones > 0
        ? <span className="hb-store-rating"><Star size={13} fill="currentColor" aria-hidden="true" /> {calificacion.toFixed(1)} <em>({nf.format(opiniones)} {opiniones === 1 ? 'opinión' : 'opiniones'})</em></span>
        : <span className="hb-store-rating is-new">Aún sin opiniones</span>}
      {comuna && <span className="hb-store-line"><MapPin size={14} aria-hidden="true" /> {comuna}</span>}
      {horario && <span className="hb-store-line"><Clock size={14} aria-hidden="true" /> {horario}</span>}
      <span className="hb-store-chips">{etiquetas.map((etiqueta) => <span key={etiqueta}>{etiqueta}</span>)}</span>
      {dato && <span className="hb-store-line"><Check size={14} className="is-ok" aria-hidden="true" /> {dato}</span>}
      {accion}
    </article>
  );
}
