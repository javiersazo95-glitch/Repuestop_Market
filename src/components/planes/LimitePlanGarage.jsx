import React, { useEffect, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { profilePath, ROUTES } from '../../routes/paths';
import { usePlanAutomotora, usePlanGarage } from '../../hooks/usePlanGarage';
import { montoCLP } from '../../utils/activacionTienda';
import { alLlegarAlLimite } from '../../utils/limitePlan';
import { avisoDeLimite, PLAN_GRATIS, planQueSigue } from '../../utils/planGarage';
import { abrirTiendita } from '../tiendita/Tiendita';
import { HojaVista } from '../vista';
import '../../styles/plan-garage.css';

const CONSULTAS = 'repuestin.mes';
const YA_AVISADO = 'rt-plan-consultas';
const SUMAR = { auto: 'Solo sumar un auto', viajes: 'Sumar 5 viajes', consultas: 'Sumar 50 consultas', autos: 'Sumar 5 autos' };

/** Quedarse sin consultas se avisa una vez al día: Repuestín sigue respondiendo lo básico. */
function tocaAvisarConsultas() {
  const hoy = new Date().toDateString();
  try {
    if (localStorage.getItem(YA_AVISADO) === hoy) return false;
    localStorage.setItem(YA_AVISADO, hoy);
  } catch { /* navegación privada: se avisa igual */ }
  return true;
}

/**
 * Cuando el servidor frena algo por el plan del Garage, ofrece cómo seguir. Va sobre las rutas: así agregar un auto,
 * anotar los km, preguntarle a Repuestín o publicar una venta lo muestran igual, sin repetirlo en cada vista.
 */
export default function LimitePlanGarage() {
  const ir = useNavigate();
  const garage = usePlanGarage();
  const automotora = usePlanAutomotora();
  const { plan, activo } = automotora.activo ? automotora : garage;
  const [limite, setLimite] = useState(null);
  useEffect(() => (activo ? alLlegarAlLimite((l) => { if (l.clave !== CONSULTAS || tocaAvisarConsultas()) setLimite(l); }) : undefined), [activo]);
  if (!activo || !limite) return null;

  const aviso = avisoDeLimite(limite.clave);
  const sigue = planQueSigue(plan?.planCodigo, automotora.activo);
  // Los viajes sueltos y los autos de más son para quien ya paga un plan.
  const puedeSumar = !['viajes', 'autos'].includes(aviso.extra) || (plan?.planCodigo && plan.planCodigo !== PLAN_GRATIS);
  const cerrar = () => setLimite(null);
  const llevar = (ruta) => { cerrar(); ir(ruta); };
  return (
    <HojaVista titulo={limite.mensaje.replace(/\.$/, '')} bajada={aviso.detalle} className="pg-limite" onCerrar={cerrar}>
      {sigue && (
        <>
          <ul className="pg-puntos">{sigue.beneficios(aviso.filas).map((b) => <li key={b}><Check size={18} strokeWidth={3} aria-hidden="true" />{b}</li>)}</ul>
          <div className="pg-precio"><span><strong>Plan {sigue.nombre}</strong><small>Se renueva cada mes. Cancelas cuando quieras.</small></span><span><b>{montoCLP(sigue.precio)}</b><small>al mes</small></span></div>
          <button type="button" className="pg-boton" onClick={() => llevar(profilePath('planes'))}>Ver los planes <ArrowRight size={18} aria-hidden="true" /></button>
        </>
      )}
      {SUMAR[aviso.extra] && puedeSumar && <button type="button" className="vp-boton is-suave" onClick={() => { cerrar(); if (!abrirTiendita('extras')) ir(profilePath('planes')); }}>{SUMAR[aviso.extra]}</button>}
      {aviso.extra === 'pausa' && <button type="button" className="vp-boton is-suave" onClick={() => llevar(ROUTES.garagePlan)}>Cambiar el auto activo</button>}
      <button type="button" className="vp-enlace" onClick={cerrar}>Ahora no</button>
    </HojaVista>
  );
}
