import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Building2, CarFront, Check, MessagesSquare, Store, User, UserPlus, Users, Wrench } from 'lucide-react';
import { personPath } from '../../routes/paths';
import { DEFAULT_STORE_COVER, DEFAULT_TALLER_COVER } from '../../services/adapters';
import { listarConductores } from '../../services/comunidadApi';
import { useInclinar } from '../vista';
import { Cara, EtiquetaPerfil } from './Piezas';
import { useCuentaId, useSeguidos } from './usarComunidad';
import '../../styles/comunidad-social.css';

export const TIPOS_PERSONA = [
  { id: 'TODOS', texto: 'Todos', icono: Users },
  { id: 'COMPRADOR', texto: 'Conductores', icono: User },
  { id: 'TALLER', texto: 'Talleres', icono: Wrench },
  { id: 'TIENDA', texto: 'Tiendas', icono: Store },
  { id: 'AUTOMOTORA', texto: 'Automotoras', icono: Building2 },
];

export const PORTADAS = { COMPRADOR: '/garage/viaje-banner.webp', TIENDA: DEFAULT_STORE_COVER, TALLER: DEFAULT_TALLER_COVER, AUTOMOTORA: '/automotora/portada-panel.webp' };
const ICONOS = { COMPRADOR: CarFront, TIENDA: Store, TALLER: Wrench, AUTOMOTORA: Building2 };

/** La portada de alguien. Si la suya no carga, queda la de su tipo; y si tampoco, el color. */
export function Portada({ perfil, src, children }) {
  const Icono = ICONOS[perfil];
  return (
    <div className={`cs-portada es-${perfil.toLowerCase()}`}>
      <img key={src || perfil} src={src || PORTADAS[perfil]} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { if (src && !e.target.dataset.otra) { e.target.dataset.otra = '1'; e.target.src = PORTADAS[perfil]; } else e.target.style.display = 'none'; }} />
      <i aria-hidden="true"><Icono size={26} /></i>
      {children}
    </div>
  );
}

export function BotonSeguir({ siguiendo, onClick, nombre, disabled }) {
  return <button type="button" className={`vp-boton cs-seguir ${siguiendo ? 'is-suave is-puesto' : ''}`} aria-pressed={siguiendo} disabled={disabled} onClick={onClick} aria-label={siguiendo ? `Dejar de seguir a ${nombre}` : `Seguir a ${nombre}`}>{siguiendo ? <><Check size={18} aria-hidden="true" /> Siguiendo</> : <><UserPlus size={18} aria-hidden="true" /> Seguir</>}</button>;
}

const cuantas = (n) => (n === 0 ? 'Aún no publica' : `${n} ${n === 1 ? 'publicación' : 'publicaciones'}`);

export function TarjetaPersona({ autor, publicaciones, siguiendo, propio, onSeguir, onAbrir, etiqueta, portada }) {
  const inclinar = useInclinar(3);
  return (
    <article className={`cs-persona es-${autor.perfil.toLowerCase()} ${etiqueta ? 'is-promocionada' : ''}`} {...inclinar}>
      {etiqueta}
      <Portada perfil={autor.perfil} src={portada || (autor.perfil === 'COMPRADOR' && autor.usuarioId % 2) ? portada || '/garage/agregar-auto.webp' : undefined} />
      <Cara autor={autor} tamano={88} />
      <Link to={personPath(autor.usuarioId)} onClick={onAbrir}>{autor.nombre}</Link>
      <EtiquetaPerfil perfil={autor.perfil} />
      <small><MessagesSquare size={16} aria-hidden="true" /> {cuantas(publicaciones)}</small>
      {propio ? <small className="cs-tu">Este es tu perfil</small> : <BotonSeguir siguiendo={siguiendo} nombre={autor.nombre} onClick={onSeguir} />}
    </article>
  );
}

/** Quién está en la Comunidad y a quiénes sigo. */
export function useGente() {
  const cuenta = useCuentaId();
  const todos = useQuery({ queryKey: ['comunidad', cuenta, 'personas', ''], queryFn: () => listarConductores(''), staleTime: 30_000 });
  const seguidos = useSeguidos();
  const ids = useMemo(() => new Set((seguidos.data || []).map((s) => s.autor.usuarioId)), [seguidos.data]);
  return { cuenta, todos, seguidos, ids };
}

/** A quién seguir: los que más publican, primero los del mismo tipo que se está mirando. */
export function Sugeridos({ seguir, sin, tipo, titulo = 'A quién seguir' }) {
  const { cuenta, todos, seguidos, ids } = useGente();
  if (!todos.data || !seguidos.data) return null;
  const lista = todos.data.filter((c) => c.autor.usuarioId !== cuenta && c.autor.usuarioId !== sin && !ids.has(c.autor.usuarioId))
    .sort((a, b) => (b.autor.perfil === tipo) - (a.autor.perfil === tipo) || b.publicaciones - a.publicaciones).slice(0, 4);
  if (!lista.length) return null;
  return (
    <section className="vp-caja cs-caja">
      <h3><UserPlus size={20} aria-hidden="true" /> {titulo}</h3>
      <ul className="cs-sugeridos">{lista.map((c) => (
        <li key={`${c.autor.usuarioId}-${c.autor.perfil}`}>
          <Link to={personPath(c.autor.usuarioId)}><Cara autor={c.autor} tamano={48} /><span><b>{c.autor.nombre}</b><small>{cuantas(c.publicaciones)}</small></span></Link>
          <button type="button" onClick={() => seguir.mutate({ ...c, seguir: true })} aria-label={`Seguir a ${c.autor.nombre}`} title="Seguir"><UserPlus size={20} aria-hidden="true" /></button>
        </li>
      ))}</ul>
    </section>
  );
}
