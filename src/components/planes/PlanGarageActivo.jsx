import React from 'react';
import { ChevronDown, CreditCard, Crown, Loader2, ReceiptText } from 'lucide-react';
import { fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { avisoSinCupo, barraDeUso, enDiasGratis, nombrePlanGarage, planCompletoDesde, ultimoDia } from '../../utils/planGarage';
import { Estado } from '../vista';
import CancelarPlan, { textoCancelado } from './CancelarPlan';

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

/** Qué pasa con el plan y, si hace falta, el botón que lo resuelve. */
function Situacion({ datos, onMantener, ocupado }) {
  const monto = montoCLP(datos.proximoMonto || 0);
  const mantener = (texto, clase = 'vp-boton') => (
    <button type="button" className={clase} onClick={onMantener} disabled={ocupado}>{ocupado && <Loader2 size={18} className="spin-icon" aria-hidden="true" />}{texto}</button>
  );
  if (datos.estado === 'IMPAGA') {
    return (
      <>
        <p>No pudimos cobrar tu renovación. Paga hasta el {fechaLarga(datos.plazoHasta)} para conservar tu plan.</p>
        {datos.pagoUrl && <a className="pg-boton" href={datos.pagoUrl} target="_blank" rel="noopener noreferrer">Pagar {monto}</a>}
      </>
    );
  }
  if (datos.terminaEl) return <><p>{textoCancelado(ultimoDia(datos.terminaEl))}</p>{mantener('Volver a activar')}</>;
  if (datos.pendiente) {
    return (
      <>
        <p>Desde el {fechaLarga(datos.pendiente.desde)} pasas al {nombrePlanGarage(datos.pendiente.planCodigo)}: {monto} {datos.pendiente.periodicidad === 'ANUAL' ? 'al año' : 'al mes'}.</p>
        {mantener('No cambiar', 'vp-boton is-suave')}
      </>
    );
  }
  const { pruebaHasta, mitadMeses, montoNormal } = datos.automotora || {};
  const gratis = pruebaHasta && datos.proximoCobro && !datos.cobros.some((c) => c.estado === 'PAGADO');
  return (
    <>
      <p>{gratis && `Gratis hasta el ${fechaLarga(pruebaHasta)}. `}{datos.proximoCobro ? `Se cobran ${monto} el ${fechaLarga(datos.proximoCobro)}.` : 'Estamos procesando tu renovación.'}</p>
      {mitadMeses > 0 && <p>{mitadMeses === 1 ? 'Te queda 1 cobro' : `Te quedan ${mitadMeses} cobros`} a mitad de precio. Después pagas {montoCLP(montoNormal)} al mes.</p>}
    </>
  );
}

/** El plan contratado: en qué está, cuánto lleva usado, la tarjeta y cómo cambiarlo. */
export function PlanGarageActivo({ datos, ocupado, onMantener, onTarjeta, onCambiar }) {
  const impaga = datos.estado === 'IMPAGA';
  const completoDesde = planCompletoDesde(datos);
  return (
    <div className="vg-dos">
      <section className="vp-caja" aria-label="Tu plan">
        <h3><Crown size={20} aria-hidden="true" /> Plan {nombrePlanGarage(datos.planCodigo)} <Estado tono={impaga ? 'rojo' : 'verde'}>{impaga ? 'Sin pagar' : 'Activo'}</Estado></h3>
        <Situacion datos={datos} onMantener={onMantener} ocupado={ocupado} />
        {!impaga && datos.proximoCobro && !datos.terminaEl && <button type="button" className="vp-boton" onClick={onCambiar}>Cambiar de plan</button>}
      </section>
      <section className="vp-caja" aria-label="Lo que llevas usado">
        <h3>Lo que llevas usado</h3>
        <UsosDelPlan usos={datos.usos} />
        {datos.automotora?.autosEnPausa > 0 && <p>{avisoSinCupo(datos.automotora.autosEnPausa, enDiasGratis(datos))}{completoDesde && ` Desde el ${fechaLarga(completoDesde)} vuelven los que caben en tu plan.`}</p>}
        {datos.tarjetaUltimos4 && (
          <p className="pg-tarjeta"><CreditCard size={20} aria-hidden="true" /> <span>{nombreTarjeta(datos.tarjetaTipo)} •••• {datos.tarjetaUltimos4}</span>
            <button type="button" className="vp-enlace" onClick={onTarjeta} disabled={ocupado}>Cambiar tarjeta</button></p>
        )}
      </section>
    </div>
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
  <p className="pg-cancelar"><CancelarPlan perfil={datos.perfil === 'AUTOMOTORA' ? 'automotora' : 'garage'} impago={datos.estado === 'IMPAGA'} hasta={datos.proximoCobro ? ultimoDia(datos.proximoCobro) : ''} onCancelar={onCancelar} /></p>
);
