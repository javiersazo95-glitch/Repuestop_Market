import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import { resolveMediaUrl } from '../../services/api';
import { urlVideo, useReproductor } from './reproductor';
import '../../styles/reels.css';

/**
 * Los reels a pantalla completa, como historias: barras de avance arriba, pasa solo al siguiente y un botón abajo. Nada va encima del
 * video, porque YouTube no lo permite. `de(reel)` dice de quién es: { nombre, logo, boton, alTocar }.
 */
export default function VisorReels({ reels, desde = 0, de, onCerrar }) {
  const dialogo = useRef(null);
  const [cual, setCual] = useState(desde);
  const [fin, setFin] = useState(false);
  const [vez, setVez] = useState(0);
  const reel = reels[cual];
  const ir = useCallback((n) => {
    if (n < 0 || n >= reels.length) return;
    setFin(false);
    setCual(n);
  }, [reels.length]);
  const { marco, alCargar, avance, falla } = useReproductor(`${reel.id}-${vez}`, () => (cual + 1 < reels.length ? ir(cual + 1) : setFin(true)));

  useEffect(() => {
    const d = dialogo.current;
    d?.showModal?.();
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = antes; d?.close?.(); };
  }, []);

  const dueno = de(reel);
  const quieto = fin || falla;
  return createPortal(
    <dialog ref={dialogo} className="rv" aria-label={`${reel.titulo}, de ${dueno.nombre}`} onCancel={(e) => { e.preventDefault(); onCerrar(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') ir(cual + 1); else if (e.key === 'ArrowLeft') ir(cual - 1); }}>
      {reels.length > 1 && <button type="button" className="rv-lado" disabled={cual === 0} onClick={() => ir(cual - 1)} aria-label="Reel anterior"><ChevronLeft size={26} aria-hidden="true" /></button>}
      <div className="rv-caja">
        <div className="rv-barras" aria-hidden="true">
          {reels.map((r, i) => <i key={r.id}><b style={{ transform: `scaleX(${i < cual || (i === cual && fin) ? 1 : i === cual ? avance : 0})` }} /></i>)}
        </div>
        <header>
          {dueno.logo ? <img src={dueno.logo} alt="" referrerPolicy="no-referrer" /> : <i aria-hidden="true">{(dueno.nombre || 'R')[0].toUpperCase()}</i>}
          <p aria-live="polite"><b>{dueno.nombre}</b><span>{reel.titulo}</span></p>
          <button type="button" onClick={onCerrar} aria-label="Cerrar"><X size={26} aria-hidden="true" /></button>
        </header>
        <div className="rv-video">
          {quieto ? (
            <>
              <img src={resolveMediaUrl(reel.imagenUrl)} alt="" />
              {falla ? <p role="status">Este video ya no está disponible.</p>
                : <button type="button" onClick={() => { setFin(false); setVez((v) => v + 1); }}><RotateCcw size={20} aria-hidden="true" /> Ver de nuevo</button>}
            </>
          ) : (
            <iframe key={`${reel.id}-${vez}`} ref={marco} onLoad={alCargar} src={urlVideo(reel.videoId)} title={`${reel.titulo}, de ${dueno.nombre}`}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          )}
        </div>
        <button type="button" className="rv-boton" onClick={() => { onCerrar(); dueno.alTocar(); }}>{dueno.boton}</button>
      </div>
      {reels.length > 1 && <button type="button" className="rv-lado" disabled={cual === reels.length - 1} onClick={() => ir(cual + 1)} aria-label="Reel siguiente"><ChevronRight size={26} aria-hidden="true" /></button>}
    </dialog>,
    document.body,
  );
}
