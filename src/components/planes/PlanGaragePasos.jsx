import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { compararPlanesPath } from '../../routes/paths';
import { ArrowLeft, Check, CreditCard, Loader2, Lock, Wallet } from 'lucide-react';
import { CONDICIONES_PLAN_AUTOMOTORA } from '../../data/condicionesPlanAutomotora';
import { CONDICIONES_PLAN_GARAGE } from '../../data/condicionesPlanGarage';
import { fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { planesDe } from '../../data/planes';
import { esPlanGratis } from '../../utils/planesServidor';
import { beneficiosPlanGarage, cupoDePrueba, esPlanAutomotora, primerCobroTras, proximoCobroDesde } from '../../utils/planGarage';
import { HojaVista } from '../vista';

const cada = (periodicidad) => (periodicidad === 'ANUAL' ? 'cada año' : 'cada mes');
const monto = (plan, periodicidad) => (periodicidad === 'ANUAL' ? plan.anual : plan.mensual);

const Periodo = ({ periodicidad, onPeriodo }) => (
  <div className="pg-periodo" role="group" aria-label="Cómo pagar">
    <button type="button" aria-pressed={periodicidad === 'MENSUAL'} onClick={() => onPeriodo('MENSUAL')}>Mensual</button>
    <button type="button" aria-pressed={periodicidad === 'ANUAL'} onClick={() => onPeriodo('ANUAL')}>Anual <em>1 mes gratis</em></button>
  </div>
);
/** El Gratis del comprador no trae nada del Garage: dice lo que igual puede hacer. */
const queTrae = (codigo) => { const suyos = beneficiosPlanGarage(codigo); return suyos.length ? suyos : planesDe('garage').enTodos; };
const Puntos = ({ codigo }) => <ul className="pg-puntos">{queTrae(codigo).map((b) => <li key={b}><Check size={18} strokeWidth={3} aria-hidden="true" />{b}</li>)}</ul>;
const alPeriodo = (periodicidad) => (periodicidad === 'ANUAL' ? 'al año' : 'al mes');

/** «Lo que incluye» el plan que ya tiene. */
export const IncluyePlanGarage = ({ codigo }) => (
  <section className="vp-caja" aria-label="Lo que incluye tu plan"><h3><Check size={20} aria-hidden="true" /> Lo que incluye</h3><Puntos codigo={codigo} /></section>
);

/**
 * «Cambiar de plan»: arriba el que tiene, marcado «Tu plan», y debajo solo los otros. Con pago anual a la venta, el suyo se puede
 * pasar de mensual a anual.
 */
export function CambiarPlanGarage({ datos, elegido, periodicidad, onElegir, onPeriodo, onSeguir, onVolver, ocupado }) {
  const suyo = datos.planes.find((p) => p.codigo === datos.planCodigo);
  const otros = datos.planes.filter((p) => !esPlanGratis(p.codigo) && (p.codigo !== datos.planCodigo || periodicidad !== datos.periodicidad));
  const opcion = otros.find((p) => p.codigo === elegido);
  return (
    <>
      {suyo && (
        <section className="pg-plan es-gratis is-mio" aria-label="Tu plan">
          <span className="pg-plan-cabeza"><strong>{suyo.nombre} <em>Tu plan</em></strong><span><b>{montoCLP(monto(suyo, datos.periodicidad))}</b><small>{alPeriodo(datos.periodicidad)}</small></span></span>
          <p>{beneficiosPlanGarage(suyo.codigo).slice(0, 2).join(' · ')}</p>
        </section>
      )}
      {datos.planes.some((p) => p.anual != null) && <Periodo periodicidad={periodicidad} onPeriodo={onPeriodo} />}
      <fieldset className="pg-planes">
        <legend>Puedes cambiar a</legend>
        {otros.map((p) => (
          <label key={p.codigo} className="pg-plan">
            <span className="pg-plan-cabeza">
              <input type="radio" name="plan-garage" value={p.codigo} checked={p.codigo === elegido} onChange={() => onElegir(p.codigo)} />
              <strong>{p.nombre}</strong>
              <span><b>{montoCLP(monto(p, periodicidad))}</b><small>{alPeriodo(periodicidad)}</small></span>
            </span>
            <Puntos codigo={p.codigo} />
          </label>
        ))}
      </fieldset>
      <div className="pg-acciones">
        <Link className="vp-enlace" to={compararPlanesPath()}>Comparar los planes en detalle</Link>
        <button type="button" className="vp-boton is-suave" onClick={onVolver}><ArrowLeft size={18} aria-hidden="true" /> Volver a mi plan</button>
        <button type="button" className="pg-boton" onClick={onSeguir} disabled={!opcion || ocupado}>{ocupado && <Loader2 size={18} className="spin-icon" aria-hidden="true" />}
          {!opcion ? 'Elige un plan' : opcion.codigo === datos.planCodigo ? `Pasar a pago ${periodicidad === 'ANUAL' ? 'anual' : 'mensual'}` : `Cambiar al ${opcion.nombre}`}</button>
      </div>
    </>
  );
}

/** Primer paso de quien aún no tiene plan: los planes, con el marcado abierto, y si se paga al mes o al año. */
export function ElegirPlanGarage({ planes, elegido, actual, periodicidad, oferta, onElegir, onPeriodo, onSeguir, ocupado }) {
  const opcion = planes.find((p) => p.codigo === elegido);
  return (
    <>
      {planes.some((p) => p.anual != null) && <Periodo periodicidad={periodicidad} onPeriodo={onPeriodo} />}
      <fieldset className="pg-planes">
        <legend className="vp-solo-lector">Elige tu plan</legend>
        {planes.map((p) => {
          const gratis = esPlanGratis(p.codigo);
          return (
            <label key={p.codigo} className={`pg-plan ${gratis ? 'es-gratis' : ''}`}>
              <span className="pg-plan-cabeza">
                {!gratis && <input type="radio" name="plan-garage" value={p.codigo} checked={p.codigo === elegido} onChange={() => onElegir(p.codigo)} />}
                <strong>{gratis ? 'Gratis' : p.nombre}</strong>
                <span><b>{montoCLP(monto(p, periodicidad))}</b><small>{p.codigo === actual ? 'tu plan hoy' : gratis ? 'sin plan' : periodicidad === 'ANUAL' ? 'al año' : 'al mes'}</small></span>
              </span>
              {oferta?.pruebaDias > 0 && !gratis && <p className="pg-oferta">{oferta.pruebaDias} días gratis{p.lanzamiento != null && ` y después ${montoCLP(p.lanzamiento)} los primeros ${oferta.mitadMeses} cobros`}</p>}
              <Puntos codigo={p.codigo} />
            </label>
          );
        })}
      </fieldset>
      <div className="pg-acciones">
        <button type="button" className="pg-boton" onClick={onSeguir} disabled={!opcion || ocupado}>{ocupado && <Loader2 size={18} className="spin-icon" aria-hidden="true" />}Seguir con el {opcion?.nombre || 'plan'}</button>
      </div>
    </>
  );
}

/** Segundo paso: cuánto paga hoy, cuándo es el próximo cobro y aceptar. `cambio`: lo que calculó el servidor si ya tenía un plan. */
export function ConfirmarPlanGarage({ opcion, periodicidad, cambio, oferta, enPrueba, acepta, onAcepta, onPagar, onVolver, ocupado, children }) {
  const prueba = !cambio && oferta?.pruebaDias > 0;
  const hoy = cambio ? cambio.cargoHoy : prueba ? 0 : monto(opcion, periodicidad);
  const proximo = fechaLarga(cambio?.proximoCobro || (prueba ? primerCobroTras(new Date(), oferta.pruebaDias) : proximoCobroDesde(new Date(), periodicidad)));
  const primero = opcion.lanzamiento ?? opcion.mensual;
  const conMitad = prueba && opcion.lanzamiento != null;
  // Cambia de plan con cobros a mitad de precio por delante: también ve lo que pagará cuando terminen.
  const despues = cambio && oferta?.mitadMeses > 0 && cambio.proximoMonto < opcion.mensual;
  const texto = cambio
    ? `Acepto las condiciones: ${cambio.cargoHoy > 0 ? `${montoCLP(cambio.cargoHoy)} hoy y ` : ''}${montoCLP(cambio.proximoMonto)} ${cada(periodicidad)} desde el ${proximo}${despues ? ` y ${montoCLP(opcion.mensual)} después de ${oferta.mitadMeses} cobros` : ''}, con cobro automático.`
    : prueba ? `Acepto las condiciones: ${montoCLP(primero)} cada mes desde el ${proximo}${conMitad ? ` y ${montoCLP(opcion.mensual)} después de ${oferta.mitadMeses} cobros` : ''}, con cobro automático. Cancelo cuando quiera.`
      : `Acepto las condiciones: ${montoCLP(hoy)} hoy y ${cada(periodicidad)}, con cobro automático. Cancelo cuando quiera.`;
  return (
    <>
      <div className="vg-dos">
        <section className="vp-caja" aria-label="Cuánto pagas">
          <h3><Wallet size={20} aria-hidden="true" /> Plan {opcion.nombre}</h3>
          <dl className="pg-datos">
            <div className="es-hoy"><dt>Pagas hoy</dt><dd>{montoCLP(hoy)}</dd></div>
            {cambio && !cambio.alMomento && <div><dt>Empieza</dt><dd>{fechaLarga(cambio.desde)}</dd></div>}
            {prueba && <div><dt>Gratis</dt><dd>{oferta.pruebaDias} días, hasta {cupoDePrueba(oferta)}</dd></div>}
            {cambio && enPrueba && <div><dt>Hasta el próximo cobro</dt><dd>{cupoDePrueba(oferta)}</dd></div>}
            <div><dt>{prueba ? 'Primer cobro' : 'Próximo cobro'}</dt><dd>{proximo}</dd></div>
            {prueba && <div><dt>{conMitad ? `Los primeros ${oferta.mitadMeses} cobros` : 'Pagas'}</dt><dd>{montoCLP(primero)} al mes</dd></div>}
            {conMitad && <div><dt>Después</dt><dd>{montoCLP(opcion.mensual)} al mes</dd></div>}
            {cambio && <div><dt>Desde ese día pagas</dt><dd>{montoCLP(cambio.proximoMonto)} {cada(periodicidad)}</dd></div>}
            {despues && <div><dt>Después de {oferta.mitadMeses} cobros</dt><dd>{montoCLP(opcion.mensual)} al mes</dd></div>}
            <div><dt>Incluye IVA</dt><dd>Sí</dd></div>
          </dl>
        </section>
        <section className="vp-caja" aria-label="Aceptar y pagar">
          <h3><CreditCard size={20} aria-hidden="true" /> {hoy > 0 ? 'Aceptar y pagar' : 'Aceptar'}</h3>
          <label className="vg-acepto"><input type="checkbox" checked={acepta} onChange={(e) => onAcepta(e.target.checked)} disabled={ocupado} /><span>{texto}</span></label>
          <CondicionesPlanGarage texto={esPlanAutomotora(opcion.codigo) ? CONDICIONES_PLAN_AUTOMOTORA : CONDICIONES_PLAN_GARAGE} />
          {children}
          <button type="button" className="pg-boton" onClick={onPagar} disabled={!acepta || ocupado}>
            {ocupado && <Loader2 size={18} className="spin-icon" aria-hidden="true" />}{prueba ? 'Inscribir tarjeta y empezar gratis' : !cambio ? 'Inscribir tarjeta y pagar' : hoy > 0 ? 'Pagar y cambiar' : 'Confirmar el cambio'}
          </button>
          <p className="vg-linea vg-nota-pie"><Lock size={16} aria-hidden="true" /> Tu tarjeta se guarda en Flow. RepuesTop no la ve.</p>
        </section>
      </div>
      <button type="button" className="vp-enlace" onClick={onVolver} disabled={ocupado}><ArrowLeft size={18} aria-hidden="true" /> Volver</button>
    </>
  );
}

/** Las condiciones completas, en una ventana. */
function CondicionesPlanGarage({ texto }) {
  const [ver, setVer] = useState(false);
  return (
    <>
      <button type="button" className="vp-enlace" onClick={() => setVer(true)}>Ver las condiciones</button>
      {ver && <HojaVista titulo="Condiciones del plan" onCerrar={() => setVer(false)}><p className="pg-condiciones">{texto}</p></HojaVista>}
    </>
  );
}
