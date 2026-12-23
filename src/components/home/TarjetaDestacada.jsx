import React, { useState } from 'react';
import { useInclinar } from '../vista/Vivo';
import { BadgeCheck, Check, Clock, MapPin, Star } from 'lucide-react';

const nf = new Intl.NumberFormat('es-CL');

/**
 * Tarjeta de una tienda, un taller o una automotora del inicio, con su banner arriba. Si el banner no carga queda su color.
 * `cifra` es [número, qué es] y reemplaza a las opiniones; `accion` es el enlace a su ficha.
 */
export default function TarjetaDestacada({
  rotulo, portada, encuadre, foto, iniciales, color, nombre, verificada, calificacion, opiniones, comuna, horario, etiquetas = [], dato, cifra, accion,
}) {
  const inclinar = useInclinar(3);
  const [rota, setRota] = useState(null);
  const [logoRoto, setLogoRoto] = useState(null);
  return (
    <article className="hb-store-card" style={color ? { '--marca': color } : undefined} {...inclinar}>
      <div className="hb-store-portada">
        {portada && rota !== portada && <img src={portada} alt="" loading="lazy" referrerPolicy="no-referrer" style={encuadre ? { objectPosition: encuadre } : undefined} onError={() => setRota(portada)} />}
        {rotulo && <span className="hb-store-tag" title="Paga por salir primero">{rotulo}</span>}
      </div>
      <div className="hb-store-top">
        <span className="hb-store-avatar">
          {foto && logoRoto !== foto ? <img src={foto} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setLogoRoto(foto)} /> : <b>{iniciales}</b>}
        </span>
        <span className="hb-store-name">
          <strong title={nombre}>
            <span>{nombre}</span>
            {verificada && <BadgeCheck size={16} aria-label="Verificada" />}
          </strong>
        </span>
      </div>
      {cifra ? <span className="hb-store-cifra"><b>{nf.format(cifra[0])}</b> {cifra[1]}</span> : opiniones == null ? null : opiniones > 0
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
