import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { listarReelsDe } from '../../services/reelsApi';
import VisorReels from './VisorReels';
import '../../styles/reels.css';

/** Los círculos que caben a la vista; con más, aparecen las flechas. */
const A_LA_VISTA = 3;

/** Los reels de un negocio y el que está abierto. Si fallan, su perfil se ve como siempre. */
export function useHistorias(tipo, id) {
  const { data } = useQuery({ queryKey: ['reels', tipo, String(id)], queryFn: () => listarReelsDe(tipo, id), enabled: id != null && id !== '', staleTime: 60_000, retry: false });
  const [abierto, setAbierto] = useState(null);
  return { reels: data || [], abierto, abrir: setAbierto, cerrar: () => setAbierto(null) };
}

/** El logo con el aro de historia. Sin reels, el logo queda igual. */
export function LogoHistoria({ historias, nombre, children }) {
  if (!historias.reels.length) return children;
  return (
    <button type="button" className="rh-logo" onClick={() => historias.abrir(0)} aria-label={`Ver la historia de ${nombre}`}>
      {children}
      <i aria-hidden="true" />
      <b aria-hidden="true">Ver historia</b>
    </button>
  );
}

/** Los reels como destacadas: un círculo con su título. `clase`: dónde va en ese perfil. */
export function Destacadas({ historias, nombre, clase = '' }) {
  const { reels, abrir } = historias;
  const [desde, setDesde] = useState(0);
  if (!reels.length) return null;
  const ultimo = Math.max(0, reels.length - A_LA_VISTA);
  const inicio = Math.min(desde, ultimo);
  return (
    <div className={`rh ${reels.length === 1 ? 'is-uno' : ''} ${ultimo ? 'con-flechas' : ''} ${clase}`} role="group" aria-label={`Reels de ${nombre}`}>
      {ultimo > 0 && <button type="button" className="rh-flecha" disabled={inicio === 0} onClick={() => setDesde(inicio - 1)} aria-label="Reels anteriores"><ChevronLeft size={18} aria-hidden="true" /></button>}
      <ul>
        {reels.slice(inicio, inicio + A_LA_VISTA).map((r, i) => (
          <li key={r.id}>
            <button type="button" onClick={() => abrir(inicio + i)} aria-label={`Ver el reel ${r.titulo}`}>
              <i><img src={resolveMediaUrl(r.imagenUrl)} alt="" loading="lazy" /></i>
              <span>{r.titulo}</span>
            </button>
          </li>
        ))}
      </ul>
      {ultimo > 0 && <button type="button" className="rh-flecha" disabled={inicio === ultimo} onClick={() => setDesde(inicio + 1)} aria-label="Más reels"><ChevronRight size={18} aria-hidden="true" /></button>}
    </div>
  );
}

/** El reel abierto, si hay uno. `boton` y `alTocar`: a dónde lleva después de verlo. */
export function HistoriaAbierta({ historias, nombre, logo, boton, alTocar }) {
  if (historias.abierto == null || !historias.reels.length) return null;
  return <VisorReels reels={historias.reels} desde={historias.abierto} de={() => ({ nombre, logo, boton, alTocar })} onCerrar={historias.cerrar} />;
}
