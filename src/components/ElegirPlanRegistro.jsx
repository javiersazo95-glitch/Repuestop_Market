import React from 'react';
import { Check, Loader2 } from 'lucide-react';
import { montoCLP } from '../utils/activacionTienda';
import { beneficiosDelPlan, lanzamientoDe } from '../utils/planBeneficios';
import { precioLanzamiento } from './ElegirPlanPaso';
import { standardRateLabel } from '../utils/pricing';
import '../styles/activar-tienda.css';

/** Lo que toda tienda tiene en cualquier plan: no se limita lo que usa el comprador (propuesta de planes, 4-dic). */
const INCLUIDO_EN_TODOS = [
  'Búsqueda por patente',
  'Cotizaciones y chat con compradores',
  'Atender encargos y necesidades de compra',
  'Fallas automotrices y Comunidad',
  'Recomendación de Repuestín',
  'Pago con Flow y mediación',
];

/**
 * Fase 1 del registro de tienda: solo elegir el plan. No cobra ni pide tarjeta; el plan viaja con el registro
 * y se activa cuando la cuenta queda aprobada.
 */
export default function ElegirPlanRegistro({ planes, elegido, onElegir }) {
  if (!planes.length) return <p className="at-plan-vacio"><Loader2 size={18} className="spin" /> Cargando planes…</p>;
  const cupo = planes.map((p) => lanzamientoDe(p, planes)).find(Boolean)?.cupo;
  // La implementación la fija el servidor por plan; si todos cobran lo mismo se dice una vez.
  const implementaciones = [...new Set(planes.map((p) => Number(p.implementacion) || 0))];
  const implementacion = implementaciones.length === 1 ? implementaciones[0] : null;

  return (
    <div className="founder-reg-card at-activar at-paso-plan">
      <h2>Elige tu plan</h2>
      <p className="at-paso-nota">
        <strong>Hoy no pagas nada.</strong> Activas el plan cuando aprobemos tus documentos y puedes cambiarlo antes.
        {cupo ? ` Descuento de lanzamiento para las primeras ${cupo} tiendas de cada plan.` : ''}
      </p>
      <div className="at-incluido">
        <h3>Incluido en todos los planes</h3>
        <ul>
          {INCLUIDO_EN_TODOS.map((texto) => <li key={texto}><Check size={14} aria-hidden="true" /><span>{texto}</span></li>)}
        </ul>
      </div>
      <h3 className="at-cambia">Lo que cambia según el plan</h3>
      <div className="at-planes">
        {planes.map((p) => {
          const incluye = beneficiosDelPlan(p.beneficios).filter((b) => !b.pronto).map((b) => b.texto);
          return (
            <section key={p.codigo} className={`at-planes-tarjeta${p.codigo === elegido ? ' actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
              <h3>{p.nombre}</h3>
              <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
              {precioLanzamiento(p, planes) && <p className="at-planes-lanzamiento">{precioLanzamiento(p, planes)}</p>}
              <ul>
                {incluye.map((texto) => <li key={texto}><Check size={14} aria-hidden="true" /><span>{texto}</span></li>)}
              </ul>
              <button type="button" className="at-planes-elegir" onClick={() => onElegir(p.codigo)}>
                Elegir {p.nombre}
              </button>
            </section>
          );
        })}
      </div>
      <p className="at-costos">
        <strong>Costos de cualquier plan.</strong>{' '}
        {implementacion > 0 && `Implementación única de ${montoCLP(implementacion)}, que se paga al activar. `}
        {implementacion === null && 'Implementación única según el plan, que se paga al activar. '}
        {`Comisión de ${standardRateLabel()} + IVA por venta. Los montos incluyen IVA.`}
      </p>
    </div>
  );
}
