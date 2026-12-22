import React, { useState } from 'react';
import { ArrowLeft, Check, CreditCard, Loader2, Lock, Wallet } from 'lucide-react';
import { CONDICIONES_PLAN_GARAGE } from '../../data/condicionesPlanGarage';
import { fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { beneficiosPlanGarage, PLAN_GRATIS, proximoCobroDesde } from '../../utils/planGarage';
import { HojaVista } from '../vista';

const cada = (periodicidad) => (periodicidad === 'ANUAL' ? 'cada año' : 'cada mes');
const monto = (plan, periodicidad) => (periodicidad === 'ANUAL' ? plan.anual : plan.mensual);

/** Primer paso: los planes, con el marcado abierto, y si se paga al mes o al año. */
export function ElegirPlanGarage({ planes, elegido, actual, periodicidad, onElegir, onPeriodo, onSeguir, onVolver, ocupado }) {
  const opcion = planes.find((p) => p.codigo === elegido);
  return (
    <>
      <div className="pg-periodo" role="group" aria-label="Cómo pagar">
        <button type="button" aria-pressed={periodicidad === 'MENSUAL'} onClick={() => onPeriodo('MENSUAL')}>Mensual</button>
        <button type="button" aria-pressed={periodicidad === 'ANUAL'} onClick={() => onPeriodo('ANUAL')}>Anual <em>2 meses gratis</em></button>
      </div>
      <fieldset className="pg-planes">
        <legend className="vp-solo-lector">Elige tu plan</legend>
        {planes.map((p) => {
          const gratis = p.codigo === PLAN_GRATIS;
          return (
            <label key={p.codigo} className={`pg-plan ${gratis ? 'es-gratis' : ''}`}>
              <span className="pg-plan-cabeza">
                {!gratis && <input type="radio" name="plan-garage" value={p.codigo} checked={p.codigo === elegido} onChange={() => onElegir(p.codigo)} />}
                <strong>{gratis ? 'Gratis' : p.nombre}</strong>
                <span><b>{montoCLP(monto(p, periodicidad))}</b><small>{p.codigo === actual ? 'tu plan hoy' : gratis ? 'siempre' : periodicidad === 'ANUAL' ? 'al año' : 'al mes'}</small></span>
              </span>
              <ul className="pg-puntos">{beneficiosPlanGarage(p.codigo).map((b) => <li key={b}><Check size={18} strokeWidth={3} aria-hidden="true" />{b}</li>)}</ul>
            </label>
          );
        })}
      </fieldset>
      <div className="pg-acciones">
        {onVolver && <button type="button" className="vp-boton is-suave" onClick={onVolver}><ArrowLeft size={18} aria-hidden="true" /> Volver a mi plan</button>}
        <button type="button" className="pg-boton" onClick={onSeguir} disabled={!opcion || ocupado}>{ocupado && <Loader2 size={18} className="spin-icon" aria-hidden="true" />}Seguir con el {opcion?.nombre || 'plan'}</button>
      </div>
    </>
  );
}

/** Segundo paso: cuánto paga hoy, cuándo es el próximo cobro y aceptar. `cambio`: lo que calculó el servidor si ya tenía un plan. */
export function ConfirmarPlanGarage({ opcion, periodicidad, cambio, acepta, onAcepta, onPagar, onVolver, ocupado, children }) {
  const hoy = cambio ? cambio.cargoHoy : monto(opcion, periodicidad);
  const proximo = fechaLarga(cambio?.proximoCobro || proximoCobroDesde(new Date(), periodicidad));
  const texto = cambio
    ? `Acepto las condiciones: ${cambio.cargoHoy > 0 ? `${montoCLP(cambio.cargoHoy)} hoy y ` : ''}${montoCLP(cambio.proximoMonto)} ${cada(periodicidad)} desde el ${proximo}, con cobro automático.`
    : `Acepto las condiciones: ${montoCLP(hoy)} hoy y ${cada(periodicidad)}, con cobro automático. Cancelo cuando quiera.`;
  return (
    <>
      <div className="vg-dos">
        <section className="vp-caja" aria-label="Cuánto pagas">
          <h3><Wallet size={20} aria-hidden="true" /> Plan {opcion.nombre}</h3>
          <dl className="pg-datos">
            <div className="es-hoy"><dt>Pagas hoy</dt><dd>{montoCLP(hoy)}</dd></div>
            {cambio && !cambio.alMomento && <div><dt>Empieza</dt><dd>{fechaLarga(cambio.desde)}</dd></div>}
            <div><dt>Próximo cobro</dt><dd>{proximo}</dd></div>
            {cambio && <div><dt>Desde ese día pagas</dt><dd>{montoCLP(cambio.proximoMonto)} {cada(periodicidad)}</dd></div>}
            <div><dt>Incluye IVA</dt><dd>Sí</dd></div>
          </dl>
        </section>
        <section className="vp-caja" aria-label="Aceptar y pagar">
          <h3><CreditCard size={20} aria-hidden="true" /> {hoy > 0 ? 'Aceptar y pagar' : 'Aceptar'}</h3>
          <label className="vg-acepto"><input type="checkbox" checked={acepta} onChange={(e) => onAcepta(e.target.checked)} disabled={ocupado} /><span>{texto}</span></label>
          <CondicionesPlanGarage />
          {children}
          <button type="button" className="pg-boton" onClick={onPagar} disabled={!acepta || ocupado}>
            {ocupado && <Loader2 size={18} className="spin-icon" aria-hidden="true" />}{!cambio ? 'Inscribir tarjeta y pagar' : hoy > 0 ? 'Pagar y cambiar' : 'Confirmar el cambio'}
          </button>
          <p className="vg-linea vg-nota-pie"><Lock size={16} aria-hidden="true" /> Tu tarjeta se guarda en Flow. RepuesTop no la ve.</p>
        </section>
      </div>
      <button type="button" className="vp-enlace" onClick={onVolver} disabled={ocupado}><ArrowLeft size={18} aria-hidden="true" /> Volver</button>
    </>
  );
}

/** Las condiciones completas, en una ventana. */
function CondicionesPlanGarage() {
  const [ver, setVer] = useState(false);
  return (
    <>
      <button type="button" className="vp-enlace" onClick={() => setVer(true)}>Ver las condiciones</button>
      {ver && <HojaVista titulo="Condiciones del plan" onCerrar={() => setVer(false)}><p className="pg-condiciones">{CONDICIONES_PLAN_GARAGE}</p></HojaVista>}
    </>
  );
}
