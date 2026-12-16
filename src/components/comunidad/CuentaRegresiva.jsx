import React, { useEffect, useState } from 'react';
import { faltante } from '../../utils/comunidad';

/** La hora, que avanza cada segundo. */
export function useAhora(activo = true) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    if (!activo) return undefined;
    const reloj = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(reloj);
  }, [activo]);
  return ahora;
}

/** Días, horas, minutos y segundos que quedan hasta `iso`. Al llegar a cero llama `onFin` una vez. */
export default function CuentaRegresiva({ iso, etiqueta, compacta, onFin }) {
  const ahora = useAhora();
  const { dias, horas, min, seg, total } = faltante(iso, ahora);
  const termino = total === 0;
  useEffect(() => { if (termino) onFin?.(); }, [termino]); // eslint-disable-line react-hooks/exhaustive-deps
  const partes = [[dias, dias === 1 ? 'día' : 'días'], [horas, 'horas'], [min, 'min'], [seg, 'seg']];
  return (
    <div className={`co-cuenta ${compacta ? 'is-compacta' : ''} ${total < 48 * 3600 * 1000 ? 'is-urgente' : ''}`} role="timer" aria-live="off" aria-label={`${etiqueta} ${dias} días, ${horas} horas y ${min} minutos`}>
      <small aria-hidden="true">{etiqueta}</small>
      <span aria-hidden="true">{partes.map(([n, nombre]) => <i key={nombre}><b key={n}>{String(n).padStart(2, '0')}</b><em>{nombre}</em></i>)}</span>
    </div>
  );
}
