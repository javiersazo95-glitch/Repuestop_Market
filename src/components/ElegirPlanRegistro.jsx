import React from 'react';
import { Check, Crown, Loader2 } from 'lucide-react';
import { montoCLP } from '../utils/activacionTienda';
import { beneficiosParaRegistro } from '../utils/planBeneficios';
import { precioLanzamiento } from './ElegirPlanPaso';
import {
  founderOfferLabel, founderQuota, founderRateIsDiscounted, founderRateLabel, standardRateLabel,
} from '../utils/pricing';
import { remoteConfig } from '../remoteConfig/remoteConfig';
import '../styles/activar-tienda.css';

/** Lo que toda tienda tiene en cualquier plan: no se limita lo que usa el comprador (propuesta de planes, 4-dic). */
const INCLUIDO_EN_TODOS = [
  'Te encuentran por patente',
  'Cotizaciones y chat con compradores',
  'Atiendes encargos y necesidades de compra',
  'Fallas automotrices y Comunidad',
  'Repuestín te puede recomendar',
  'Pago con Flow y mediación',
];

/** Una moneda vale $50 (igual que en el resto del sitio); el Top cuesta `inventario.top.costo` monedas. */
const PESOS_POR_MONEDA = 50;

/** «a, b y c» */
function enumerar(partes) {
  if (partes.length < 2) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`;
}

/**
 * Fase 1 del registro de tienda: solo elegir el plan. El plan viaja con el registro y se activa cuando la
 * cuenta queda aprobada. Básico lista todo lo que trae; cada plan siguiente, solo lo que suma.
 */
export default function ElegirPlanRegistro({ planes, elegido, onElegir }) {
  if (!planes.length) return <p className="at-plan-vacio"><Loader2 size={18} className="spin" /> Cargando planes…</p>;
  // La implementación la fija el servidor por plan; si todos cobran lo mismo se dice una vez.
  const implementaciones = [...new Set(planes.map((p) => Number(p.implementacion) || 0))];
  const implementacion = implementaciones.length === 1 ? implementaciones[0] : null;
  const valorTop = (Number(remoteConfig.parametro('inventario.top.costo', 200)) || 0) * PESOS_POR_MONEDA;
  // El plan del medio se sugiere solo cuando hay tres o más.
  const recomendado = planes.length >= 3 ? planes[Math.floor(planes.length / 2)].codigo : null;

  // Lo de fundadora sale de la configuración: la comisión rebajada solo se ofrece si está configurada (pendiente de decidir).
  const fundadora = [
    founderRateIsDiscounted() && `${founderRateLabel()} de comisión en tu marcha blanca de ${founderOfferLabel()}`,
    'distintivo de tienda fundadora',
    'carga asistida de tu catálogo',
  ].filter(Boolean);

  return (
    <div className="founder-reg-card at-activar at-paso-plan">
      <h2>Elige tu plan</h2>
      <p className="at-fundadora">
        <Crown size={16} aria-hidden="true" />
        <span><strong>Primeras {founderQuota()} tiendas:</strong> {enumerar(fundadora)}.</span>
      </p>
      <div className="at-planes">
        {planes.map((p, i) => {
          const anterior = i > 0 ? planes[i - 1] : null;
          const suma = beneficiosParaRegistro(p.beneficios, anterior?.beneficios, valorTop);
          const incluye = anterior ? suma : [...INCLUIDO_EN_TODOS, ...suma];
          const clases = ['at-planes-tarjeta', p.codigo === elegido && 'actual', p.codigo === recomendado && 'recomendado']
            .filter(Boolean).join(' ');
          return (
            <section key={p.codigo} className={clases} aria-label={`Plan ${p.nombre}`}>
              <div className="at-planes-cabeza">
                <h3>{p.nombre}</h3>
                {p.codigo === recomendado && <span className="at-planes-sello">Recomendado</span>}
              </div>
              <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
              {precioLanzamiento(p, planes) && <p className="at-planes-lanzamiento">{precioLanzamiento(p, planes)}</p>}
              <p className="at-planes-incluye">{anterior ? `Todo lo de ${anterior.nombre}, más:` : 'Incluye:'}</p>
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
