import React from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Check, User } from 'lucide-react';
import { ROUTES } from '../routes/paths';
import { montoCLP } from '../utils/activacionTienda';
import ComisionGrande from './planes/ComisionGrande';
import { Estado, VistaPerfil } from './vista';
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

/** Lo que trae un plan. */
export function PlanIncluye({ incluye, etiqueta }) {
  if (!incluye.length) return null;
  return (
    <ul className="vd-incluye" aria-label={etiqueta}>
      {incluye.map((texto) => <li key={texto}><Check size={17} aria-hidden="true" /><span>{texto}</span></li>)}
    </ul>
  );
}

/** Los datos del cobro en cifras grandes. `datos`: { etiqueta, valor, detalle, icono }. */
export function PlanDatos({ datos }) {
  return (
    <dl className="vd-hechos">
      {datos.filter(Boolean).map(({ etiqueta, valor, detalle, icono: Icono }) => (
        <div key={etiqueta}>
          <dt><Icono size={18} aria-hidden="true" /> {etiqueta}</dt>
          <dd>{valor}</dd>
          {detalle && <dd className="is-detalle">{detalle}</dd>}
        </div>
      ))}
    </dl>
  );
}

/**
 * Los planes lado a lado, con su comisión en grande. `planes`: { codigo, nombre, precio, comision, recomendado, puntos, frenteA,
 * elegido, marca }; `frenteA` es el plan con que se comparan los puntos y `marca`, lo que dice en vez del botón (el que ya tiene).
 */
export function PlanesTienda({ planes, rotulo, onElegir, deshabilitado }) {
  // Se resalta el que ya eligió; si no eligió, el recomendado.
  const resaltado = planes.find((p) => p.elegido) ?? planes.find((p) => p.recomendado);
  return (
    <div className="vd-planes">
      {planes.map((p) => (
        <section key={p.codigo} className={`vp-caja ${p.marca || p === resaltado ? 'is-actual' : ''}`} aria-label={`Plan ${p.nombre}`}>
          <h3>{p.nombre} {p.elegido ? <Estado tono="verde">Tu elección</Estado> : p.recomendado && !p.marca && <Estado tono="azul">Recomendado</Estado>}</h3>
          <p className="vd-precio"><strong>{montoCLP(p.precio)}</strong> al mes</p>
          <ComisionGrande porcentaje={p.comision} chica />
          <div>
            {p.frenteA && p.puntos.length > 0 && <p className="vd-frente">Comparado con el {p.frenteA}:</p>}
            <PlanIncluye incluye={p.puntos} />
          </div>
          {p.marca ? <span className="vd-planes-marca">{p.marca}</span>
            : <button type="button" className="vp-boton" disabled={deshabilitado} onClick={() => onElegir(p.codigo)}>{rotulo(p)}</button>}
        </section>
      ))}
    </div>
  );
}
