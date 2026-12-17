import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { contestPath, postPath, ROUTES } from '../../../routes/paths';
import { resolveMediaUrl } from '../../../services/api';
import { faltante, hitoConcurso, parrafosBases, textoCompartir } from '../../../utils/comunidad';
import { useAhora } from '../../comunidad/CuentaRegresiva';
import { Boton, Estado, Hoja, Ico, IconoApp, Txt } from '../ui';
import { compartir } from './compartir';
import { Cara } from './piezas';

export const miles = (n) => Math.round(n || 0).toLocaleString('es-CL');
/** La pantalla donde se escribe la participación. */
export const aParticipar = (id) => `${ROUTES.community}?publicar=1&concurso=${id}`;

const POR_VENCER_MS = 48 * 3600 * 1000;
function insigniaDe(c, ahora) {
  if (c.estado === 'VIGENTE') return new Date(c.terminaEn).getTime() - ahora < POR_VENCER_MS ? ['purple', 'time', 'Próximo a vencer'] : ['amber', 'star', 'Concurso vigente'];
  return { PROXIMO: ['blue', 'calendar', 'Próximamente'], EN_REVISION: ['neutral', 'hourglass', 'Eligiendo ganador'] }[c.estado] || ['green', 'trophy', 'Finalizado'];
}

/** La imagen del premio completa, con su insignia abajo; sin imagen, una portada azul con el regalo y el premio escrito. */
export function ImagenPremio({ concurso: c, grande }) {
  const [rota, setRota] = useState(null);
  const [proporcion, setProporcion] = useState(16 / 9);
  const [tono, icono, texto] = insigniaDe(c, Date.now());
  const insignia = <Estado chico tono={tono} icono={icono}>{texto}</Estado>;
  const src = resolveMediaUrl(c.imagenUrl);
  if (src && rota !== src) {
    return (
      <div className={`ac-premio con-imagen ${grande ? 'es-grande' : ''}`}>
        <figure style={{ aspectRatio: proporcion }}>
          <img src={src} alt="" aria-hidden="true" referrerPolicy="no-referrer" />
          <img src={src} alt={`Premio: ${c.premio}`} referrerPolicy="no-referrer" onError={() => setRota(src)} onLoad={({ target: i }) => setProporcion(Math.min(2.4, Math.max(4 / 3, i.naturalWidth / i.naturalHeight || 16 / 9)))} />
        </figure>
        {insignia}
      </div>
    );
  }
  const s = grande ? 96 : 80;
  return (
    <div className={`ac-premio ${grande ? 'es-grande' : ''}`}>
      {insignia}
      <span><Txt v="overline">Gana</Txt><Txt v={grande && c.premio.length <= 40 ? 'h2' : 'h3'} as="b">{c.premio}</Txt></span>
      <i style={{ width: s, height: s }}><IconoApp nombre="premios" s={Math.round(s * 0.72)} /></i>
    </div>
  );
}

const dos = (n) => String(n).padStart(2, '0');
/** «Cierra en 03 días · 14 horas · 27 min · 18 seg». Al llegar a cero llama `onFin` una vez. */
export function Cuenta({ hito, onFin }) {
  const { dias, horas, min, seg, total } = faltante(hito.iso, useAhora());
  const termino = total === 0;
  useEffect(() => { if (termino) onFin?.(); }, [termino]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ac-cuenta" role="timer" aria-live="off" aria-label={`${hito.etiqueta} ${dias} días, ${horas} horas, ${min} minutos`}>
      <Txt v="label" w={700}><Ico n="time-outline" s={20} /> {hito.etiqueta}</Txt>
      <div aria-hidden="true">{[[dias, dias === 1 ? 'día' : 'días'], [horas, horas === 1 ? 'hora' : 'horas'], [min, 'min'], [seg, 'seg']].map(([n, unidad], i) => <span key={i}><Txt v="h3" as="b">{dos(n)}</Txt><Txt v="overline" c="muted">{unidad}</Txt></span>)}</div>
    </div>
  );
}

export const compartirConcurso = (c, decir) => compartir({ titulo: c.titulo, texto: textoCompartir(c), url: `${window.location.origin}${contestPath(c.id)}` }, decir);
export const Compartir = ({ concurso: c, decir, className = '' }) => <button type="button" className={`ac-compartir ${className}`} aria-label={`Compartir ${c.titulo}`} onClick={() => compartirConcurso(c, decir)}><Ico n="share-social-outline" s={20} /></button>;

/** Un concurso en la lista. Tocar la imagen o el texto abre el detalle. */
export function TarjetaConcurso({ concurso: c, puede, decir, onBases, onFin }) {
  const hito = hitoConcurso(c);
  const aqui = contestPath(c.id);
  const principal = c.miParticipacionId ? <Boton tipo="tonal" alto="sm" ancho icono="checkmark-circle" to={postPath(c.miParticipacionId)}>Ver mi participación</Boton>
    : c.estado === 'VIGENTE' && puede ? <Boton alto="sm" ancho icono="gift" to={aParticipar(c.id)}>¡Participar!</Boton>
      : <Boton tipo="tonal" alto="sm" ancho icono="chevron-forward" to={aqui}>{{ FINALIZADO: 'Ver ganador', EN_REVISION: 'Ver participaciones' }[c.estado] || 'Ver detalle'}</Boton>;
  return (
    <article className="ap-carta ac-tarjeta-concurso">
      <Link to={aqui} aria-label={`Ver concurso ${c.titulo}`}><ImagenPremio concurso={c} /></Link>
      <div>
        <div className="ac-concurso-titulo"><Txt v="h3"><Link to={aqui}>{c.titulo}</Link></Txt><Compartir concurso={c} decir={decir} /></div>
        <Txt c="muted" as="p">{c.descripcion}</Txt>
        <ul className="ac-datos">{[['people', miles(c.participaciones), c.participaciones === 1 ? 'participa' : 'participan'], ['trophy-outline', 1, 'premio'], ['ticket-outline', 1, 'entrada por persona']].map(([icono, n, texto]) => <li key={texto}><Ico n={icono} s={20} c="var(--p)" /><Txt v="label" w={700}>{n}</Txt> <Txt v="label" c="muted">{texto}</Txt></li>)}</ul>
        {hito ? <Cuenta hito={hito} onFin={onFin} /> : c.ganador ? <Ganador autor={c.ganador} /> : <Txt v="caption" c="muted" as="p">Cerró: {new Date(c.terminaEn).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' })}. Pronto anunciamos al ganador.</Txt>}
      </div>
      <footer><Boton tipo="borde" alto="sm" ancho icono="document-text-outline" onClick={onBases}>Ver bases</Boton>{principal}</footer>
      {c.estado === 'VIGENTE' && !puede && !c.miParticipacionId && <Txt v="caption" c="muted" as="p" centro>En este concurso participan solo compradores.</Txt>}
    </article>
  );
}

const Ganador = ({ autor }) => <div className="ac-ganador"><Cara autor={autor} s={32} /><span><Txt v="overline">Ganó</Txt><Txt v="strong" l={1}>{autor.nombre}</Txt></span><Ico n="trophy" s={24} c="var(--oro)" /></div>;

/** Las bases completas en una hoja, con el botón para participar si se puede. */
export function HojaBases({ concurso: c, puede, onCerrar }) {
  return (
    <Hoja titulo={`Bases: ${c.titulo}`} onCerrar={onCerrar} pie={c.estado === 'VIGENTE' && !c.miParticipacionId && puede && <Boton ancho to={aParticipar(c.id)}>¡Participar ahora!</Boton>}>
      {parrafosBases(c.bases).map((p) => <Txt key={p} as="p">{p}</Txt>)}
    </Hoja>
  );
}
