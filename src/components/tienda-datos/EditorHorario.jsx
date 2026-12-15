import React, { useState } from 'react';
import { applyPreset, formatOpeningHours, parseOpeningHours, SCHEDULE_PRESETS } from '../../data/openingHours';
import OpeningHoursPicker from '../talleres/OpeningHoursPicker';

/** El horario, a un toque. Sin uno que se pueda leer, primero se parte de un ejemplo. */
export default function EditorHorario({ horario, onHorario }) {
  const [agenda, setAgenda] = useState(() => parseOpeningHours(horario));
  const cambiar = (nueva) => { setAgenda(nueva); onHorario(formatOpeningHours(nueva)); };

  if (agenda) return <div className="td-horario"><OpeningHoursPicker schedule={agenda} onChange={cambiar} /></div>;
  return (
    <>
      <p className="te-nota">{horario ? <>Hoy dice «{horario}». Elige uno parecido para ordenarlo por días:</> : 'Elige el más parecido al tuyo. Después ajustas los días y las horas.'}</p>
      <div className="te-tarjetones">
        {SCHEDULE_PRESETS.map((ejemplo) => (
          <button key={ejemplo.label} type="button" onClick={() => cambiar(applyPreset(ejemplo))}>
            <strong>{ejemplo.label}</strong>
            {formatOpeningHours(applyPreset(ejemplo)).split('; ').map((tramo) => <small key={tramo}>{tramo}</small>)}
          </button>
        ))}
      </div>
    </>
  );
}
