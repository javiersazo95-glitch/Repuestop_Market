import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import CalendarioComprador from './CalendarioComprador';
import CalendarioTaller from './CalendarioTaller';
import '../../styles/vista-perfil.css';
import '../../styles/calendario.css';

const ANCHO = 1080;
const MARGEN = 12;
const ALTO = 640; // lo que necesita para leerse bien
const ALTO_MINIMO = 480;

/** Dónde cuelga el panel: bajo el icono y pegado a él, sin salirse de la pantalla. Si el icono está muy abajo, sube y va sin punta. En el celular lo ocupa todo (calendario.css). */
function dondeVa(ancla) {
  const caja = ancla?.isConnected ? ancla.getBoundingClientRect() : null;
  if (!caja?.width) return { '--arriba': '76px', '--derecha': `${MARGEN}px`, '--punta': '-40px' };
  const total = document.documentElement.clientWidth;
  const ancho = Math.min(ANCHO, total - MARGEN * 2);
  const centro = caja.left + caja.width / 2;
  const derecha = Math.min(Math.max(MARGEN, total - centro - 60), total - ancho - MARGEN);
  const alto = document.documentElement.clientHeight;
  const cuelga = Math.max(MARGEN, caja.bottom + 12);
  const cabe = alto - cuelga >= ALTO_MINIMO;
  return { '--arriba': `${Math.round(cabe ? cuelga : Math.max(MARGEN, alto - ALTO - MARGEN))}px`, '--derecha': `${Math.round(derecha)}px`, '--punta': cabe ? `${Math.round(total - derecha - centro - 9)}px` : '-40px' };
}

/**
 * El calendario de la cuenta, desplegado desde el icono de arriba: el mes a la izquierda y el día elegido a la derecha. Se cierra
 * con Escape, con la X o tocando afuera, y el foco vuelve al icono.
 */
export default function PanelCalendario({ perfil, fecha, ancla, onCerrar }) {
  const caja = useRef(null);
  const [lugar, setLugar] = useState(() => dondeVa(ancla));
  useLayoutEffect(() => {
    const ubicar = () => setLugar(dondeVa(ancla));
    ubicar();
    window.addEventListener('resize', ubicar);
    return () => window.removeEventListener('resize', ubicar);
  }, [ancla]);

  useEffect(() => {
    const antes = document.activeElement;
    caja.current?.focus();
    const alPresionar = (event) => {
      // Si hay otra ventana encima (el chat, la reserva), responde ella.
      const capas = document.querySelectorAll('[aria-modal="true"]');
      if (capas[capas.length - 1] !== caja.current) return;
      if (event.key === 'Escape') { event.stopPropagation(); onCerrar(); }
      if (event.key !== 'Tab') return;
      const focos = [...caja.current.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), [tabindex="0"]')].filter((el) => el.offsetParent !== null && el.tabIndex >= 0);
      if (!focos.length) return;
      const fuera = document.activeElement === caja.current || !caja.current.contains(document.activeElement);
      if (event.shiftKey && (fuera || document.activeElement === focos[0])) { event.preventDefault(); focos[focos.length - 1].focus(); }
      else if (!event.shiftKey && document.activeElement === focos[focos.length - 1]) { event.preventDefault(); focos[0].focus(); }
    };
    document.addEventListener('keydown', alPresionar, true);
    document.body.classList.add('ca-abierto');
    return () => {
      document.removeEventListener('keydown', alPresionar, true);
      document.body.classList.remove('ca-abierto');
      (ancla?.isConnected ? ancla : antes)?.focus?.();
    };
  }, [ancla, onCerrar]);

  const Contenido = perfil === 'taller' ? CalendarioTaller : CalendarioComprador;
  return createPortal(
    <div className="vp-velo ca-velo" style={lugar} role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCerrar(); }}>
      <section className={`ca es-${perfil}`} role="dialog" aria-modal="true" aria-label={perfil === 'taller' ? 'Calendario del taller' : 'Mi calendario'} tabIndex={-1} ref={caja}>
        <button type="button" className="ca-cerrar" onClick={onCerrar} aria-label="Cerrar el calendario"><X size={22} aria-hidden="true" /></button>
        <Contenido fechaInicial={fecha} onCerrar={onCerrar} />
      </section>
    </div>,
    document.body,
  );
}
