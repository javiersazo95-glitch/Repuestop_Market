import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, X } from 'lucide-react';
import OpeningHoursPicker from './talleres/OpeningHoursPicker';
import { createDefaultSchedule, formatOpeningHours, parseOpeningHours } from '../data/openingHours';

/** «Lun a Vie 09:00 a 18:00; Sab y Dom …» en tramos de días y horas. Un texto libre queda entero. */
function tramos(horario) {
  return horario.split(';').map((tramo) => tramo.trim()).filter(Boolean).map((tramo) => {
    const partes = /^(.+?)\s+(\d{1,2}:\d{2}\s+a\s+\d{1,2}:\d{2})$/.exec(tramo);
    return partes ? { dias: partes[1], horas: partes[2] } : { dias: '', horas: tramo };
  });
}

/** El selector del registro, en una ventana. Nada cambia hasta «Usar este horario». */
function VentanaHorario({ horario, onUsar, onCerrar }) {
  const [agenda, setAgenda] = useState(() => parseOpeningHours(horario) || createDefaultSchedule());
  const elegido = formatOpeningHours(agenda);

  useEffect(() => {
    const alPresionar = (evento) => { if (evento.key === 'Escape') onCerrar(); };
    document.addEventListener('keydown', alPresionar);
    return () => document.removeEventListener('keydown', alPresionar);
  }, [onCerrar]);

  return createPortal(
    <div className="pt-fondo" onClick={onCerrar}>
      <div className="pt-selector pt-ventana-horario" role="dialog" aria-modal="true" aria-label="Horario de atención" onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>Horario de atención</h3>
          <button type="button" className="pt-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={20} /></button>
        </header>
        <div className="ts-cuerpo">
          <OpeningHoursPicker schedule={agenda} onChange={setAgenda} />
        </div>
        <footer>
          <button type="button" className="pt-boton" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="pt-boton principal" disabled={!elegido} onClick={() => onUsar(elegido)}>Usar este horario</button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

/** El horario que la tienda registró, a la vista; se cambia en una ventana. */
export default function MiTiendaHorario({ horario, guardado, onChange }) {
  const [abierta, setAbierta] = useState(false);

  return (
    <div className="pt-campo">
      <span>Horario de atención {horario !== guardado && <span className="pt-alerta">· Sin guardar</span>}</span>
      <div className="pt-horario">
        {horario ? (
          <ul>
            {tramos(horario).map(({ dias, horas }) => (
              <li key={`${dias} ${horas}`}>{dias && <strong>{dias}</strong>}<span>{horas}</span></li>
            ))}
          </ul>
        ) : <span className="pt-horario-vacio">Sin horario registrado</span>}
        <button type="button" className="pt-boton" onClick={() => setAbierta(true)}>
          <Pencil size={15} /> {horario ? 'Cambiar' : 'Agregar'}
        </button>
      </div>
      {abierta && (
        <VentanaHorario horario={horario} onCerrar={() => setAbierta(false)}
          onUsar={(nuevo) => { onChange(nuevo); setAbierta(false); }} />
      )}
    </div>
  );
}
