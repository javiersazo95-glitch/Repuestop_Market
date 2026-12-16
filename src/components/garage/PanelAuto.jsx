import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, LayoutDashboard, ListChecks } from 'lucide-react';
import { garagePath, profilePath } from '../../routes/paths';
import { formatKm, saludDePiezas, vehiculoTitulo } from '../../utils/garage/garage';
import { colorPorVida } from '../../utils/garage/piezas';
import { Anillo } from '../vista';
import { Placa, useAuto } from './comun';
import FotoAuto from './FotoAuto';
import { useAccesos } from './useAccesos';
import { useAcciones, usePermisos } from './useAcciones';

/**
 * En escritorio, el auto y todas sus funciones quedan a la izquierda y la vista al lado: se pasa de una a otra sin volver
 * atrás. En pantallas más chicas no aparece y las funciones van como tarjetas en la ficha.
 */
export default function PanelAuto({ id, activa, children }) {
  const { data, isPending } = useAuto(id);
  const { esAutomotora } = usePermisos();
  const grupos = useAccesos(id);
  const vehiculo = data?.vehiculo;
  const { ejecutar, capas } = useAcciones(vehiculo);
  if (!vehiculo && !isPending) return children;
  const salud = vehiculo?.saludPuntaje ?? saludDePiezas(data?.mantenciones || []);
  const fijo = (funcion, texto, Icono) => <li><Link to={garagePath(id, funcion)} aria-current={(activa || '') === (funcion || '') ? 'page' : undefined}><Icono size={21} aria-hidden="true" /><span>{texto}</span></Link></li>;
  return (
    <div className="ga-marco">
      <aside className="ga-panel-auto" aria-label="Funciones de este auto">
        <Link className="ga-panel-volver" to={profilePath(esAutomotora ? 'flota' : 'garage')}><ArrowLeft size={17} aria-hidden="true" /> {esAutomotora ? 'Mi flota' : 'Mi Garage'}</Link>
        {vehiculo && (
          <>
            <Link className="ga-panel-foto" to={garagePath(id)} aria-label={`Resumen de ${vehiculoTitulo(vehiculo)}`}><FotoAuto auto={vehiculo} alt="" perezosa={false} /></Link>
            <div className="ga-panel-datos">
              <span><strong>{vehiculoTitulo(vehiculo)}</strong><small>{[vehiculo.anio, vehiculo.kmActual != null && formatKm(vehiculo.kmActual)].filter(Boolean).join(' · ')}</small><Placa patente={vehiculo.patente} /></span>
              <Anillo valor={salud} color={colorPorVida(salud)} tamano={62} etiqueta={salud == null ? 'Salud: falta información' : `Salud ${salud} de 100`} />
            </div>
            <nav aria-label="Qué hacer con este auto">
              <ul>{fijo(undefined, 'Resumen', LayoutDashboard)}{fijo('mantencion', 'Piezas y mantenciones', ListChecks)}</ul>
              {grupos.map(([titulo, funciones]) => (
                <React.Fragment key={titulo}>
                  <h2>{titulo}</h2>
                  <ul>{funciones.map((f) => (
                    <li key={f.imagen}><button type="button" aria-current={activa === f.imagen ? 'page' : undefined} onClick={() => ejecutar(f.accion)}>
                      <img src={`/garage/funciones/${f.imagen}.png`} alt="" /><span>{f.titulo}</span>
                      {f.cuantos > 0 && <b>{f.cuantos}<i className="vp-solo-lector"> {f.detalle}</i></b>}{f.sello && <em>{f.sello}</em>}
                    </button></li>
                  ))}</ul>
                </React.Fragment>
              ))}
            </nav>
          </>
        )}
      </aside>
      <div className="ga-marco-vista">{children}</div>
      {capas}
    </div>
  );
}
