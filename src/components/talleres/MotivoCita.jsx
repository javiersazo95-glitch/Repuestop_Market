import React from 'react';
import { CircleDot, Circle, Package, Search, Wrench } from 'lucide-react';
import { detalleDiagnostico, MOTIVO_DIAGNOSTICO, MOTIVO_REPUESTOS, tituloDiagnostico } from '../../utils/motivoCita';

function Opcion({ Icono, titulo, detalle, elegida, onElegir }) {
  return (
    <button type="button" role="radio" aria-checked={elegida} className={`bk-motivo ${elegida ? 'is-selected' : ''}`} onClick={onElegir}>
      <i aria-hidden="true"><Icono size={20} /></i>
      <span><strong>{titulo}</strong><small>{detalle}</small></span>
      {elegida ? <CircleDot size={20} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}
    </button>
  );
}

/** La pregunta que no se pasa de largo: si el taller revisa el auto o ya viene a hacer el trabajo. Igual que en la app. */
export default function MotivoCita({ diagnosticos = [], motivo, onElegir, error = '' }) {
  const hayPrevio = diagnosticos.length > 0;
  return (
    <section className="bk-card" data-testid="motivo-cita">
      <h5 className="bk-section-title"><Wrench size={17} /> ¿Para qué es esta cita? <em aria-hidden="true">*</em></h5>
      {hayPrevio && <p className="bk-hint">Este taller ya revisó tu auto. Elige si vienes a ese trabajo.</p>}
      <div className="bk-motivos" role="radiogroup" aria-label="Para qué es esta cita">
        {diagnosticos.map((d) => (
          <Opcion key={d.id} Icono={Wrench} titulo={tituloDiagnostico(d)} detalle={detalleDiagnostico(d)} elegida={motivo === `d:${d.id}`} onElegir={() => onElegir(`d:${d.id}`)} />
        ))}
        <Opcion Icono={Search} titulo={hayPrevio ? 'Otra cosa: que revisen mi auto' : 'Que revisen mi auto'} detalle="Aún no tengo los repuestos: la cita es para el diagnóstico."
          elegida={motivo === MOTIVO_DIAGNOSTICO} onElegir={() => onElegir(MOTIVO_DIAGNOSTICO)} />
        <Opcion Icono={Package} titulo={hayPrevio ? 'Otro trabajo: ya tengo los repuestos' : 'Ya tengo los repuestos'} detalle="Voy a que hagan el trabajo con las piezas que compré."
          elegida={motivo === MOTIVO_REPUESTOS} onElegir={() => onElegir(MOTIVO_REPUESTOS)} />
      </div>
      {error && <small className="bk-error" role="alert">{error}</small>}
    </section>
  );
}

/** Los repuestos que el cliente lleva a la cita: los ve él al agendar y en su cita, y también el taller. */
export function RepuestosDeLaCita({ parts, titulo }) {
  if (!parts?.length) return null;
  return (
    <section className="bk-card bk-repuestos" data-testid="repuestos-cita" aria-label={titulo}>
      <h5 className="bk-section-title"><Package size={17} /> {titulo}</h5>
      <ul>
        {parts.map((p, i) => (
          <li key={`${p.productId}-${i}`}>
            <strong>{(p.quantity ?? 1) > 1 ? `${p.quantity} × ${p.name}` : p.name}</strong>
            {p.store && <small>{p.store}</small>}
          </li>
        ))}
      </ul>
    </section>
  );
}
