import React, { useState } from 'react';
import { enviarFeedbackGarage } from '../../../services/garageApi';
import { faltanteLabel, patenteVisual, saludTone } from '../../../utils/garage/garage';
import { useAccion } from '../../garage/comun';
import { Boton, Hoja, Ico, Txt } from '../ui';
import '../../../styles/movil-garage.css';

/** Tono de la app (`StatusTone`) a color del anillo y de las barras. */
const TRAZO = { green: 'var(--bien)', amber: 'var(--ojo-t)', red: 'var(--mal-t)', neutral: 'var(--borde)' };

/** Patente como pastilla. `clara`: en las tarjetas; sin ella, placa con borde negro. */
export const Patente = ({ children, clara, className = '' }) => <span className={`ag-patente ${clara ? 'es-clara' : ''} ${className}`} aria-label={`Patente ${children}`}>{patenteVisual(children || '')}</span>;

/** Anillo de salud de 0 a 100 con el número adentro. */
export function Anillo({ puntaje, s = 52 }) {
  const g = Math.max(5, Math.round(s * 0.1));
  const r = (s - g) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="ag-anillo" style={{ width: s, height: s }} role="img" aria-label={puntaje == null ? 'Salud sin datos' : `Salud ${puntaje} de 100`}>
      <svg width={s} height={s} aria-hidden="true"><circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke="var(--linea)" strokeWidth={g} />{puntaje > 0 && <circle cx={s / 2} cy={s / 2} r={r} fill="none" stroke={TRAZO[saludTone(puntaje)] || TRAZO.neutral} strokeWidth={g} strokeLinecap="round" strokeDasharray={`${(c * Math.min(100, puntaje)) / 100} ${c}`} transform={`rotate(-90 ${s / 2} ${s / 2})`} />}</svg>
      <Txt v={s >= 60 ? 'h2' : s >= 48 ? 'h3' : 'label'} as="b" w={s >= 48 ? undefined : 800}>{puntaje ?? '—'}</Txt>
    </span>
  );
}

/** Cómo se ve una pieza según su estado: nombre, tono y color de su barra. */
export const ATENCION = {
  VENCIDO: { texto: 'Vencido', tono: 'red', barra: 'var(--mal-t)' },
  TOCA: { texto: 'Urgente', tono: 'red', barra: 'var(--mal)' },
  PRONTO: { texto: 'Próximo', tono: 'amber', barra: 'var(--ojo)' },
  OK: { texto: 'Al día', tono: 'green', barra: 'var(--bien)' },
  SIN_DATO: { texto: 'Sin dato', tono: 'neutral', barra: 'var(--borde-osc)' },
};
export const faltaDe = (m) => faltanteLabel(m);

/** Botón «i»: explica una función en simple y pregunta si sirvió (la respuesta llega al equipo). */
export function Ayuda({ seccion, titulo, parrafos, clara }) {
  const [abierta, setAbierta] = useState(false);
  const [util, setUtil] = useState(null);
  const [comentario, setComentario] = useState('');
  const [enviado, setEnviado] = useState(false);
  const { ocupado, error, correr } = useAccion();
  return (
    <>
      <button type="button" className={`ag-ayuda ${clara ? 'es-clara' : ''}`} aria-label={`Qué es: ${titulo}`} onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAbierta(true); }}><Ico n="information" s={16} /></button>
      {abierta && (
        <Hoja titulo={titulo} onCerrar={() => setAbierta(false)}>
          {parrafos.map((p) => <Txt key={p} as="p">{p}</Txt>)}
          <section className="ag-opinion">
            {enviado ? <Txt v="strong" as="p">¡Gracias! Leemos cada opinión para mejorar el Garage.</Txt> : (
              <>
                <Txt v="strong" as="p">¿Te sirve esta función?</Txt>
                <div>{[[true, 'thumbs-up', 'Sí'], [false, 'thumbs-down', 'No mucho']].map(([v, icono, texto]) => <button key={texto} type="button" aria-pressed={util === v} onClick={() => setUtil(v)}><Ico n={icono} s={20} /> {texto}</button>)}</div>
                <textarea value={comentario} onChange={(e) => setComentario(e.target.value)} maxLength={1000} placeholder="Cuéntanos qué mejorarías (opcional)" aria-label="Cuéntanos qué mejorarías" />
                {error && <Txt v="caption" c="error" as="p" role="alert">{error}</Txt>}
                <Boton ancho cargando={ocupado} disabled={util == null && !comentario.trim()} onClick={async () => { if (await correr(() => enviarFeedbackGarage(seccion, util, comentario))) setEnviado(true); }}>Enviar opinión</Boton>
              </>
            )}
          </section>
        </Hoja>
      )}
    </>
  );
}

/** Opción grande con icono de color, nombre y explicación. */
export function Opcion({ icono, color, titulo, children, ...resto }) {
  return <button type="button" className="ag-opcion" {...resto}><i style={{ background: color }}><Ico n={icono} s={20} /></i><span><Txt v="strong">{titulo}</Txt><Txt v="caption" c="muted">{children}</Txt></span><Ico n="chevron-forward" s={20} c="var(--gris)" /></button>;
}
