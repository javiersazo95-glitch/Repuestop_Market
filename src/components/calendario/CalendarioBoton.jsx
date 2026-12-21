import React from 'react';
import { CalendarDays } from 'lucide-react';
import { usePerfilCalendario, useResumenCitas } from '../../hooks/useCalendarioCuenta';
import '../../styles/calendario-boton.css';

/** Abre el calendario de la cuenta desde cualquier parte. `fecha` ('AAAA-MM-DD') es el día con que parte; `ancla`, el elemento del que cuelga. */
export const abrirCalendario = (fecha = null, ancla = null) => window.dispatchEvent(new CustomEvent('repuestop:calendario', { detail: { fecha, ancla } }));

/** El panel se descarga al acercarse al icono, para que abra sin espera. */
const adelantar = () => { import('./PanelCalendario').catch(() => {}); };

/**
 * El icono del calendario, siempre arriba para el comprador y el taller. `variante`: 'encabezado' (con su nombre), 'cuenta' (la
 * barra del perfil y las pantallas de celular) o 'celular' (el encabezado del market). El contador muestra las citas vigentes; si
 * el taller tiene solicitudes por responder, las muestra a ellas y en ámbar.
 */
export default function CalendarioBoton({ variante = 'cuenta' }) {
  const perfil = usePerfilCalendario();
  const resumen = useResumenCitas(Boolean(perfil));
  if (!perfil) return null;
  const porResponder = perfil === 'taller' ? resumen?.taller?.porResponder ?? 0 : 0;
  const vigentes = perfil === 'taller' ? resumen?.taller?.aceptadas ?? 0 : (resumen?.cliente?.pendientes ?? 0) + (resumen?.cliente?.aceptadas ?? 0);
  const cuenta = porResponder || vigentes;
  const aviso = porResponder ? `, ${porResponder} por responder` : vigentes ? `, ${vigentes} ${vigentes === 1 ? 'cita vigente' : 'citas vigentes'}` : '';
  return (
    <button type="button" className={`cb is-${variante} ${variante === 'cuenta' ? 'profile-bell-button' : ''}`} aria-haspopup="dialog" aria-label={`Abrir mi calendario${aviso}`} title="Mi calendario"
      onPointerEnter={adelantar} onFocus={adelantar} onClick={(event) => abrirCalendario(null, event.currentTarget)}>
      <span className="cb-icono"><CalendarDays size={variante === 'encabezado' ? 24 : variante === 'celular' ? 22 : 18} aria-hidden="true" />
        {cuenta > 0 && <b className={porResponder ? 'is-pendiente' : ''} aria-hidden="true">{cuenta > 99 ? '99+' : cuenta}</b>}
      </span>
      {variante === 'encabezado' && <span className="cb-texto">Calendario</span>}
    </button>
  );
}
