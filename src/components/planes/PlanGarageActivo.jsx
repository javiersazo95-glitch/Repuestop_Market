import React from 'react';
import { ChevronDown, CreditCard, Loader2, ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { compararPlanesPath } from '../../routes/paths';
import { fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { avisoSinCupo, barraDeUso, enDiasGratis, nombrePlanGarage, planCompletoDesde, queTraePlanGarage, ultimoDia } from '../../utils/planGarage';
import { resumenGarage } from '../../utils/resumenPlan';
import CancelarPlan, { textoCancelado } from './CancelarPlan';
import ResumenPlan from './ResumenPlan';

const CONCEPTOS = { ACTIVACION: 'Plan contratado', RENOVACION: 'Renovación', DIFERENCIA: 'Cambio de plan' };
const ESTADOS = { PAGADO: 'Pagado', PENDIENTE: 'En proceso', RECHAZADO: 'Sin pagar', ANULADO: 'Anulado' };
const nombreTarjeta = (tipo) => (tipo === 'AmericanExpress' ? 'Amex' : tipo || 'Tarjeta');

export function UsosDelPlan({ usos }) {
  return (
    <ul className="pg-usos">
      {usos.map(barraDeUso).map((u) => (
        <li key={u.clave}><span>{u.nombre}</span><b>{u.texto}</b><i aria-hidden="true"><i style={{ width: `${Math.round(u.avance * 100)}%` }} /></i>{u.comprado && <small>{u.comprado}</small>}</li>
      ))}
    </ul>
  );
}

/** El plan contratado: el resumen con sus botones, cuánto lleva usado y la tarjeta. */
export function PlanGarageActivo({ datos, ocupado, onMantener, onTarjeta, onCambiar, onCancelar }) {
  const impaga = datos.estado === 'IMPAGA';
  const completoDesde = planCompletoDesde(datos);
  const soloPeriodo = datos.pendiente?.planCodigo === datos.planCodigo;
  return (
    <>
      <ResumenPlan
        resumen={resumenGarage(datos)}
        aviso={datos.terminaEl && !impaga ? textoCancelado(ultimoDia(datos.terminaEl)) : undefined}
        incluye={queTraePlanGarage(datos.planCodigo)}
        acciones={(
          <>
            {impaga && datos.pagoUrl && <a className="pg-boton" href={datos.pagoUrl} target="_blank" rel="noopener noreferrer">Pagar {montoCLP(datos.proximoMonto || 0)}</a>}
            {!impaga && (datos.terminaEl || datos.pendiente) && (
              <button type="button" className="vp-boton" onClick={onMantener} disabled={ocupado}>{ocupado && <Loader2 size={18} className="spin-icon" aria-hidden="true" />}{datos.terminaEl ? 'Volver a activar' : `Seguir con ${soloPeriodo ? `pago ${datos.periodicidad === 'ANUAL' ? 'anual' : 'mensual'}` : nombrePlanGarage(datos.planCodigo)}`}</button>
            )}
            {!impaga && datos.proximoCobro && !datos.terminaEl && <button type="button" className={`vp-boton ${datos.pendiente ? 'is-suave' : ''}`} onClick={onCambiar}>Cambiar de plan</button>}
            <Link className="vp-boton is-suave" to={compararPlanesPath()}>Ver los demás planes</Link>
            {!datos.terminaEl && <CancelarPlanGarage datos={datos} onCancelar={onCancelar} />}
          </>
        )}
      />
      <section className="vp-caja" aria-label="Lo que llevas usado">
        <h3>Lo que llevas usado</h3>
        <UsosDelPlan usos={datos.usos} />
        {datos.automotora?.autosEnPausa > 0 && <p>{avisoSinCupo(datos.automotora.autosEnPausa, enDiasGratis(datos))}{completoDesde && ` Desde el ${fechaLarga(completoDesde)} vuelven los que caben en tu plan.`}</p>}
        {datos.tarjetaUltimos4 && (
          <p className="pg-tarjeta"><CreditCard size={20} aria-hidden="true" /> <span>{nombreTarjeta(datos.tarjetaTipo)} •••• {datos.tarjetaUltimos4}</span>
            <button type="button" className="vp-enlace" onClick={onTarjeta} disabled={ocupado}>Cambiar tarjeta</button></p>
        )}
      </section>
    </>
  );
}

export function CobrosPlanGarage({ cobros, onDocumento }) {
  if (!cobros.length) return null;
  return (
    <details className="vp-caja pg-cobros">
      <summary><ReceiptText size={20} aria-hidden="true" /> Mis cobros <ChevronDown size={20} aria-hidden="true" /></summary>
      <ul>
        {cobros.map((c) => (
          <li key={c.id}>
            <span><strong>{CONCEPTOS[c.concepto]} · {montoCLP(c.monto)}</strong><small>{[ESTADOS[c.estado], fechaLarga(c.pagadoAt || c.desde)].filter(Boolean).join(' · ')}</small></span>
            {c.documentoFolio && <button type="button" className="vp-enlace" onClick={() => onDocumento(c.id)}>Ver {c.documentoTipo === 'FACTURA' ? 'factura' : 'boleta'}</button>}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Con la renovación impaga no hay nada pagado que terminar de usar: pasa hoy al Gratis. */
export const CancelarPlanGarage = ({ datos, onCancelar }) => (
  <CancelarPlan perfil={datos.perfil === 'AUTOMOTORA' ? 'automotora' : 'garage'} impago={datos.estado === 'IMPAGA'} hasta={datos.proximoCobro ? ultimoDia(datos.proximoCobro) : ''} onCancelar={onCancelar} />
);
