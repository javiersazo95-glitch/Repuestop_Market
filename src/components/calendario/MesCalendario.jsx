import React, { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatAgendaMonthLabel, parseIsoDate, WEEKDAYS, weekdayIndexFromDate } from '../../data/agendaConfig';
import { correrMes, diaLargo, mesDe, semanasDelMes, sumarDias } from '../../utils/calendarioCuenta';

/** A qué día lleva cada tecla. */
const TECLAS = {
  ArrowLeft: (d) => sumarDias(d, -1), ArrowRight: (d) => sumarDias(d, 1), ArrowUp: (d) => sumarDias(d, -7), ArrowDown: (d) => sumarDias(d, 7),
  Home: (d) => sumarDias(d, -weekdayIndexFromDate(parseIsoDate(d))), End: (d) => sumarDias(d, 6 - weekdayIndexFromDate(parseIsoDate(d))),
  PageUp: (d) => correrMes(d, -1), PageDown: (d) => correrMes(d, 1),
};

/** En el celular el día queda debajo del mes: al tocar uno, se sube lo justo para que se vea sin perder el mes. */
const asomarDia = (panel) => {
  if (!panel || !window.matchMedia('(max-width: 820px)').matches) return;
  requestAnimationFrame(() => {
    const falta = panel.querySelector('.ca-derecha').getBoundingClientRect().top - panel.clientHeight * 0.5;
    if (falta > 0) panel.scrollBy({ top: falta, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
};

/**
 * El mes del calendario. `dia` es el elegido (y define el mes a la vista). `celda(iso)` entrega lo que se pinta en cada día:
 * `{ clase, contenido, dice }`, con `dice` para quien usa lector de pantalla. Las flechas mueven el día.
 */
export default function MesCalendario({ dia, hoy, onDia, onMes, celda }) {
  const caja = useRef(null);
  const porTeclado = useRef(false);
  useEffect(() => {
    if (!porTeclado.current) return;
    porTeclado.current = false;
    caja.current?.querySelector('[aria-pressed="true"]')?.focus();
  }, [dia]);
  const alPresionar = (event) => {
    const mover = TECLAS[event.key];
    if (!mover) return;
    event.preventDefault();
    porTeclado.current = true;
    onDia(mover(dia));
  };
  const mes = mesDe(dia);
  return (
    <div className="ca-mes">
      <div className="ca-mes-cabeza">
        <h3 aria-live="polite">{formatAgendaMonthLabel(parseIsoDate(dia))}</h3>
        {dia !== hoy && <button type="button" className="ca-hoy" onClick={() => onDia(hoy)}>Hoy</button>}
        <button type="button" className="ca-flecha" onClick={() => onMes(-1)} aria-label="Mes anterior"><ChevronLeft size={20} aria-hidden="true" /></button>
        <button type="button" className="ca-flecha" onClick={() => onMes(1)} aria-label="Mes siguiente"><ChevronRight size={20} aria-hidden="true" /></button>
      </div>
      <div className="ca-semana" aria-hidden="true">{WEEKDAYS.map((d) => <span key={d.id}>{d.short}</span>)}</div>
      <div className="ca-dias" key={mes} role="group" aria-label="Días del mes. Usa las flechas para moverte." ref={caja} onKeyDown={alPresionar}>
        {semanasDelMes(mes).flat().map((iso, i) => {
          if (!iso) return <span key={`hueco-${i}`} />;
          const { clase = '', contenido, dice } = celda(iso);
          return (
            <button key={iso} type="button" tabIndex={iso === dia ? 0 : -1} aria-pressed={iso === dia} aria-current={iso === hoy ? 'date' : undefined} onClick={(event) => { onDia(iso); asomarDia(event.currentTarget.closest('.ca')); }}
              className={`ca-dia ${iso < hoy ? 'es-pasado' : ''} ${clase}`} aria-label={`${diaLargo(iso)}${iso === hoy ? ', hoy' : ''}. ${dice}`}>
              <b>{Number(iso.slice(8))}</b>
              {contenido}
            </button>
          );
        })}
      </div>
    </div>
  );
}
