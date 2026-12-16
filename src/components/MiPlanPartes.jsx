import React from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Check, Clock, User } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { montoCLP } from '../utils/activacionTienda';
import { beneficiosDelPlan } from '../utils/planBeneficios';
import { VistaPerfil } from './vista';
import '../styles/vista-dinero.css';

/** El marco de «Mi plan», que es una página propia y no una pestaña del perfil. */
export function PlanMarco({ consejo, titulo, bajada, sinPerfil, children }) {
  return (
    <main className="vd-pagina">
      <VistaPerfil
        vista="mi_plan"
        perfil="seller"
        icono={BadgeCheck}
        titulo={titulo}
        bajada={bajada}
        consejo={consejo}
        className="vd-plan"
        accion={!sinPerfil && <Link className="vp-boton is-suave" to={ROUTES.profile}><User size={17} aria-hidden="true" /> Ir a mi perfil</Link>}
      >
        {children}
      </VistaPerfil>
    </main>
  );
}

/** Lo que trae un plan. `pronto`: todavía no disponible. */
export function PlanIncluye({ incluye, etiqueta }) {
  if (!incluye.length) return null;
  return (
    <ul className="vd-incluye" aria-label={etiqueta}>
      {incluye.map(({ texto, pronto }) => (
        <li key={texto} className={pronto ? 'is-pronto' : undefined}>
          {pronto ? <Clock size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
          <span>{texto}{pronto && ' · Pronto'}</span>
        </li>
      ))}
    </ul>
  );
}

/** Los datos del cobro en cifras grandes. `datos`: { etiqueta, valor, detalle, icono, esContador }. */
export function PlanDatos({ datos }) {
  return (
    <dl className="vd-hechos">
      {datos.filter(Boolean).map(({ etiqueta, valor, detalle, icono: Icono, esContador }) => (
        <div key={etiqueta}>
          <dt><Icono size={18} aria-hidden="true" /> {etiqueta}</dt>
          <dd role={esContador ? 'timer' : undefined}>{valor}</dd>
          {detalle && <dd className="is-detalle">{detalle}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Todos los planes lado a lado. `marcaDe(plan)` es lo que dice en vez del botón (el actual, el programado); sin marca se puede elegir. */
export function PlanesTienda({ planes, actual, marcaDe, onElegir, deshabilitado }) {
  return (
    <div className="vd-planes">
      {planes.map((plan) => {
        const marca = marcaDe(plan) || (!plan.disponible && 'Pronto');
        return (
          <section key={plan.codigo} className={`vp-caja ${plan.codigo === actual ? 'is-actual' : ''}`} aria-label={`Plan ${plan.nombre}`}>
            <h3>{plan.nombre}</h3>
            <p className="vd-precio"><strong>{montoCLP(plan.mensualidad)}</strong> al mes</p>
            <PlanIncluye incluye={beneficiosDelPlan(plan.beneficios)} />
            {marca ? <span className="vd-planes-marca">{marca}</span>
              : <button type="button" className="vp-boton" disabled={deshabilitado} onClick={() => onElegir(plan)}>Elegir {plan.nombre}</button>}
          </section>
        );
      })}
    </div>
  );
}
