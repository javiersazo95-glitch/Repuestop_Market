import React, { useState } from 'react';
import { Check, Clock, Loader2 } from 'lucide-react';
import { cambiarPlanTiendaApi } from '../services/api';
import { fechaLarga, montoCLP } from '../utils/activacionTienda';
import { beneficiosDelPlan } from '../utils/planBeneficios';
import PlanPopup from './PlanPopup';

/**
 * «Cambiar de plan» desde la cabecera de «Mi plan», más el aviso de un cambio ya programado. El popup muestra
 * todos los planes: el actual marcado, los que se venden con su botón y los demás como «Pronto». El botón solo
 * aparece si hay otro plan a la venta. Subir rige al momento y cobra ese día la diferencia (en los meses sin
 * mensualidad, además cada mes); bajar rige desde el próximo cobro. Sin prorrateo.
 */
export default function MiPlanCambio({ datos, planes, sellerId, onCambio }) {
  const [abierto, setAbierto] = useState(false);
  const [elegido, setElegido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const pendiente = datos.planPendiente;
  const actual = datos.plan?.codigo;

  const posicion = (codigo) => planes.findIndex((p) => p.codigo === codigo);
  const hayOtro = planes.some((p) => p.disponible && p.codigo !== actual);
  if (!pendiente && !datos.descuentoHasta && !hayOtro) return null;

  const cerrar = () => { setAbierto(false); setElegido(null); setError(''); };

  const cargoDe = (codigo) => Number(datos.cargosPorCambio?.[codigo] || 0);

  const confirmar = async (codigo) => {
    setOcupado(true);
    setError('');
    try {
      await cambiarPlanTiendaApi(sellerId, codigo, cargoDe(codigo) || undefined);
      cerrar();
      await onCambio?.();
    } catch (e) {
      setError(e?.message || 'No pudimos cambiar tu plan. Intenta nuevamente.');
    } finally {
      setOcupado(false);
    }
  };

  const sube = elegido ? posicion(elegido.codigo) > posicion(actual) : false;
  const cargo = sube ? cargoDe(elegido.codigo) : 0;
  const base = planes.find((p) => p.codigo === 'BASICO')?.mensualidad;
  const explicacion = () => {
    const precio = `${montoCLP(elegido.mensualidad)}/mes`;
    if (!sube) return `Mantienes el plan ${datos.plan.nombre} hasta tu próximo cobro; después ${elegido.nombre}, a ${precio}.`;
    if (!cargo) return `Pasas al plan ${elegido.nombre} desde hoy. ${precio} desde tu próximo cobro.`;
    const hoy = `Hoy pagas ${montoCLP(cargo)} de diferencia y pasas al plan ${elegido.nombre}.`;
    if (datos.estadoSuscripcion !== 'PRUEBA' || base == null) return `${hoy} Desde tu próximo cobro, ${precio}.`;
    return `${hoy} Mientras no pagues mensualidad se cobra cada mes la diferencia con el plan Básico `
      + `(${montoCLP(elegido.mensualidad - base)}). Desde el ${fechaLarga(datos.primerCobro)}, ${precio}.`;
  };
  const alerta = error && <p className="at-aviso at-aviso-error" role="alert">{error}</p>;

  return (
    <div className="at-plan-cambio">
      {hayOtro && (
        <button type="button" className="at-plan-boton" onClick={() => setAbierto(true)}>Cambiar de plan</button>
      )}
      {datos.descuentoHasta && (
        <p className="at-plan-descuento">Descuento de lanzamiento hasta el {fechaLarga(datos.descuentoHasta)}.</p>
      )}
      {pendiente && (
        <div className="at-plan-pendiente" role="status">
          <span>El {fechaLarga(pendiente.desde)} pasas al plan {pendiente.nombre}.</span>
          <button type="button" disabled={ocupado} onClick={() => confirmar(actual)}>
            {ocupado && <Loader2 size={16} className="spin" />} Mantener {datos.plan.nombre}
          </button>
        </div>
      )}
      {!abierto && alerta}
      {abierto && (
        <PlanPopup
          titulo={elegido ? `${sube ? 'Subir' : 'Bajar'} al plan ${elegido.nombre}` : 'Elige tu plan'}
          ancho={!elegido}
          bloqueado={ocupado}
          onCerrar={cerrar}
          pie={elegido && (
            <>
              <button type="button" className="btn-auth-secondary" disabled={ocupado} onClick={() => setElegido(null)}>Volver</button>
              <button type="button" className="btn-auth-primary" disabled={ocupado} onClick={() => confirmar(elegido.codigo)}>
                {ocupado && <Loader2 size={16} className="spin" />} {cargo ? `Pagar ${montoCLP(cargo)}` : 'Confirmar'}
              </button>
            </>
          )}
        >
          {!elegido && (
            <div className="at-planes">
              {planes.map((p) => {
                const esActual = p.codigo === actual;
                const programado = pendiente?.nombre === p.nombre;
                return (
                  <section key={p.codigo} className={`at-planes-tarjeta${esActual ? ' actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
                    <h3>{p.nombre}</h3>
                    <p className="at-planes-precio"><strong>{montoCLP(p.mensualidad)}</strong> al mes</p>
                    <ul>
                      {beneficiosDelPlan(p.beneficios).map(({ texto, pronto }) => (
                        <li key={texto} className={pronto ? 'pronto' : undefined}>
                          {pronto ? <Clock size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
                          <span>{texto}{pronto && ' · Pronto'}</span>
                        </li>
                      ))}
                    </ul>
                    {esActual ? <span className="at-planes-marca">Tu plan</span>
                      : programado ? <span className="at-planes-marca">Programado</span>
                        : !p.disponible ? <span className="at-planes-marca apagada">Pronto</span>
                          : <button type="button" className="at-planes-elegir" onClick={() => setElegido(p)}>Elegir {p.nombre}</button>}
                  </section>
                );
              })}
            </div>
          )}
          {elegido && (
            <p className="at-plan-explica">{explicacion()}</p>
          )}
          {alerta}
        </PlanPopup>
      )}
    </div>
  );
}
