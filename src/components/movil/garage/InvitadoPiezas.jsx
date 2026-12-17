import React, { useId, useState } from 'react';
import { Boton, Estado, Hoja, Ico, Txt } from '../ui';

/** Piezas de la ficha de invitado. Los estados de un área (`bien`, `ojo`, `riesgo`, `sinInfo`) toman su color con la clase `ai-<estado>`. */
export const ICONO_ESTADO = { bien: 'checkmark-circle', ojo: 'alert-circle', riesgo: 'close-circle', sinInfo: 'help-circle' };
export const TONO_ESTADO = { bien: 'green', ojo: 'amber', riesgo: 'red', sinInfo: 'neutral' };

const ICONO_PIEZA = { ACEITE_MOTOR: 'm:oil', FILTRO_ACEITE: 'm:filter-outline', FILTRO_AIRE: 'm:air-filter', FILTRO_POLEN: 'm:leaf', PASTILLAS: 'm:car-brake-abs', DISCOS: 'm:disc', LIQUIDO_FRENOS: 'm:car-brake-fluid-level', BUJIAS: 'm:flash', REFRIGERANTE: 'm:coolant-temperature', DISTRIBUCION: 'm:engine-outline', BATERIA: 'm:car-battery', NEUMATICOS: 'm:tire', SUSPENSION: 'm:car-cog' };
export const iconoPieza = (codigo) => ICONO_PIEZA[codigo] || 'm:cube-outline';

/** El (i) que explica algo en una hoja. */
export function Pista({ titulo, parrafos, s = 20, c = 'var(--p)', className = '' }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <>
      <button type="button" className={`ai-pista ${className}`} aria-label={`Qué es: ${titulo}`} onClick={() => setAbierta(true)}><Ico n="information-circle-outline" s={s} c={c} /></button>
      {abierta && <Hoja titulo={titulo} onCerrar={() => setAbierta(false)} pie={<Boton ancho onClick={() => setAbierta(false)}>Entendido</Boton>}>{parrafos.map((p) => <Txt key={p} as="p">{p}</Txt>)}</Hoja>}
    </>
  );
}

/** Tarjeta de una sección: cuadro de color con su icono, título, una línea que la explica y el (i). */
export function Tarjeta({ icono, color = 'var(--p)', titulo, bajada, ayuda, accion, id, className = '', children }) {
  return (
    <section className={`ai-tarjeta ${className}`} id={id}>
      <header className="ai-cabeza"><i style={{ background: color }}><Ico n={icono} s={20} /></i><div><Txt v="h3" as="h2">{titulo}</Txt>{bajada && <Txt v="caption" c="muted" as="p">{bajada}</Txt>}</div>{ayuda && <Pista titulo={titulo} parrafos={ayuda} />}{accion}</header>
      {children}
    </section>
  );
}

/** Píldora suave de una fila: cuántos registros hay, un valor o un estado. */
export const Pildora = ({ estado = 'sinInfo', icono, children }) => <span className={`ai-pildora ai-${estado}`}>{icono && <Ico n={icono} s={16} />}<Txt v="label" w="700">{children}</Txt></span>;

export const Sello = ({ estado, children }) => <Estado tono={TONO_ESTADO[estado]} icono={ICONO_ESTADO[estado]} borde>{children || { bien: 'Bien', ojo: 'Ojo', riesgo: 'Riesgo', sinInfo: 'Sin información' }[estado]}</Estado>;

const ARCO = { bien: ['#7BE495', '#18A957'], ojo: ['#FFE27A', '#F59E0B'], riesgo: ['#FFB199', '#D92D20'], sinInfo: ['#C9D3E3', '#9AA8BF'] };
const punto = (grados) => { const a = (grados * Math.PI) / 180; return `${50 + 45 * Math.cos(a)} ${50 + 45 * Math.sin(a)}`; };
const arco = (hasta) => `M ${punto(150)} A 45 45 0 ${hasta > 180 ? 1 : 0} 1 ${punto(150 + hasta)}`;

/** Medio aro (240°) que se llena según el puntaje. Adentro va lo que se le ponga. */
export function Medidor({ puntaje, children, className = '' }) {
  const id = useId();
  const [claro, fuerte] = ARCO[puntaje?.estado ?? 'sinInfo'];
  return (
    <span className={`ai-medidor ${className}`} role="img" aria-label={puntaje ? `Puntaje ${puntaje.valor} de 100` : 'Puntaje sin datos'}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id={id}><stop stopColor={claro} /><stop offset="1" stopColor={fuerte} /></linearGradient></defs>
        <g fill="none" strokeWidth="10" strokeLinecap="round"><path d={arco(240)} stroke="rgba(255, 255, 255, .18)" />{puntaje && <path d={arco(240 * Math.max(0.01, Math.min(1, puntaje.valor / 100)))} stroke={`url(#${id})`} />}</g></svg>
      {children}
    </span>
  );
}
