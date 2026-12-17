import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import FotoAuto from '../../garage/FotoAuto';
import { sinMovimiento } from '../../vista';
import { Ico, Txt } from '../ui';

/** Lo mínimo que se ve el garaje cerrado, aunque los datos lleguen antes: si no, la entrada pasa de largo. */
const CERRADO_MS = 700;
const ENTRAR_MS = 1420;

/**
 * Entrada al Garage de otro: el garaje cerrado dentro de un aro de luz, la puerta sube, la cámara entra hacia el auto y sube la hoja clara.
 * `estado`: cargando (queda cerrado), listo (se abre) o fallo (se desvanece). Con movimiento reducido no hay animación.
 */
export default function Porton({ estado, auto, onFin, onVolver }) {
  const [fase, setFase] = useState('');
  const inicio = useRef(Date.now());
  const fin = useRef(onFin);
  fin.current = onFin;
  const quieto = sinMovimiento();
  useEffect(() => {
    if (quieto) { fin.current(); return undefined; }
    if (estado === 'cargando') return undefined;
    const espera = estado === 'listo' ? Math.max(0, CERRADO_MS - (Date.now() - inicio.current)) : 0;
    const relojes = [setTimeout(() => setFase(estado === 'listo' ? 'entra' : 'sale'), espera), setTimeout(() => fin.current(), espera + (estado === 'listo' ? ENTRAR_MS : 250))];
    return () => relojes.forEach(clearTimeout);
  }, [estado, quieto]);
  if (quieto) return null;
  return createPortal(
    <div className={`ap ai-porton ${fase ? `es-${fase}` : ''}`}>
      <header><button type="button" onClick={onVolver} aria-label="Volver"><Ico n="arrow-back" s={24} /></button><p aria-hidden="true"><img src="/repuestop_icon.png" alt="" /><Txt v="h2" as="span" w="800">Repues<em>Top</em></Txt></p></header>
      <div className="ai-porton-centro">
        <div className="ai-porton-garaje" aria-hidden="true">
          <i className="ai-porton-aro" />
          <div className="ai-porton-interior"><FotoAuto auto={auto || { color: 'BLANCO' }} perezosa={false} /><span><i /><i /><i /><i /><i /><i /></span></div>
          <svg viewBox="0 0 100 100"><defs><linearGradient id="ai-techo" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#E6EDF6" /><stop offset="1" stopColor="#9FB3CC" /></linearGradient></defs><g fill="url(#ai-techo)"><path d="M4 40 50 6 96 40H88L50 15 12 40Z" /><path d="M12 39H20V92H12ZM80 39H88V92H80Z" /></g><path d="M16 38H84V42H16Z" fill="#C9D6E6" /></svg>
        </div>
        <Txt v="h3" as="p" c="inverse" role="status">Consultando garage...</Txt>
      </div>
      <i className="ai-porton-hoja" aria-hidden="true" />
    </div>,
    document.body,
  );
}
