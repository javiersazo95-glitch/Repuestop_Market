import React, { useState } from 'react';
import { ChevronDown, CreditCard, Crown, Loader2, ReceiptText } from 'lucide-react';
import { fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { avisoSinCupo, barraDeUso, nombrePlanGarage, planCompletoDesde, ultimoDia } from '../../utils/planGarage';
import ConfirmDialog from '../ConfirmDialog';
import { Estado } from '../vista';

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
  if (datos.terminaEl) return <><p>Cancelaste tu plan. Lo usas completo hasta el {fechaLarga(ultimoDia(datos.terminaEl))}.</p>{mantener('Seguir con mi plan')}</>;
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
        {datos.automotora?.autosEnPausa > 0 && <p>{completoDesde ? `${avisoSinCupo(datos.automotora.autosEnPausa).replace('tu plan', 'tus días gratis')} Desde el ${fechaLarga(completoDesde)} vuelven los que caben en tu plan.` : avisoSinCupo(datos.automotora.autosEnPausa)}</p>}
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

export function CancelarPlanGarage({ datos, ocupado, onCancelar }) {
  const [abierto, setAbierto] = useState(false);
  const hoy = datos.estado === 'IMPAGA' || !datos.proximoCobro;
  const mensaje = datos.perfil === 'AUTOMOTORA'
    ? (hoy ? 'Tu plan termina hoy, sin deuda. Tus autos se pausan y no se borra nada.' : `Tus autos siguen a la vista hasta el ${fechaLarga(ultimoDia(datos.proximoCobro))}. Después se pausan y no se borra nada.`)
    : hoy ? 'Vuelves hoy al plan gratis, sin deuda. No se borra nada.' : `Lo usas completo hasta el ${fechaLarga(ultimoDia(datos.proximoCobro))}. Después vuelves al plan gratis y no se borra nada.`;
  return (
    <>
      <button type="button" className="vp-enlace pg-cancelar" onClick={() => setAbierto(true)} disabled={ocupado}>Cancelar mi plan</button>
      <ConfirmDialog
        isOpen={abierto}
        title="¿Cancelar tu plan?"
        message={mensaje}
        confirmLabel="Sí, cancelar"
        onConfirm={() => { setAbierto(false); onCancelar(); }}
        onCancel={() => setAbierto(false)}
      />
    </>
  );
}
