import React from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { usePermisosTienda } from '../../hooks/usePermisosTienda';
import { compararPlanesPath, elegirPlanTiendaPath } from '../../routes/paths';
import { montoCLP } from '../../utils/activacionTienda';
import { leerPermiso, permisoPublico } from '../../utils/planesTienda';
import { HojaVista } from '../vista';
import AnimacionPermiso from './AnimacionPermiso';
import ComisionGrande from './ComisionGrande';
import '../../styles/candado-plan.css';

/** Sin lo que responde el servidor, los planes que traen esa función según «Planes y precios». */
function desdeLosPlanes(clave, { planes, filas }) {
  const valores = filas.find((f) => f.permiso === clave)?.valores;
  return planes.flatMap((p, i) => (p.precio > 0 && !p.pronto && valores?.[i] != null
    ? [{ codigo: p.codigo, nombre: p.nombre, mensualidad: p.precio, valor: valores[i] === true ? 'SI' : String(valores[i]) }] : []));
}

/**
 * Qué hace la función (Repuestín lo muestra), y los planes que la traen, del más barato al más caro, con su comisión en
 * grande. Con `onCerrar` es la ventana del candado; sin él, el bloque de una vista que el plan no incluye. `mensaje` es lo que
 * respondió el servidor: «Tu plan Básico permite hasta 2 repuestos promocionados a la vez».
 */
export default function OfertaPermiso({ clave, mensaje, onCerrar }) {
  const ir = useNavigate();
  const { permiso, plan } = usePermisosTienda();
  const perfil = usePerfilPlanes('tiendas');
  const suyo = permiso(clave);
  const publico = permisoPublico(clave);
  const nombre = suyo?.nombre ?? publico?.nombre ?? 'Esta función';
  const descripcion = suyo?.descripcion ?? publico?.descripcion ?? '';
  const abren = suyo?.abreEn ?? desdeLosPlanes(clave, perfil);
  // Un tope o una espera no es «no lo incluye»: se dice lo que trae hoy.
  const hoy = !plan?.planNombre ? '' : suyo?.permitido && suyo.valor ? `Con tu plan ${plan.planNombre}: ${leerPermiso(clave, nombre, suyo.valor)}.` : `Tu plan ${plan.planNombre} no lo incluye.`;
  const elegir = (codigo) => { onCerrar?.(); ir(elegirPlanTiendaPath(codigo)); };

  const cuerpo = (
    <div className="op">
      <AnimacionPermiso animacion={suyo?.animacion ?? publico?.animacion ?? ''} />
      {!onCerrar && <div className="op-textos"><h2>{nombre}</h2><p>{descripcion}</p></div>}
      {(mensaje || hoy) && <p className="op-aviso"><Lock size={18} aria-hidden="true" /> {mensaje || hoy}</p>}
      {abren.length > 0 && (
        <>
          <h4>{suyo?.permitido ? 'Con estos planes tienes más' : abren.length === 1 ? 'Lo tienes con este plan' : 'Lo tienes con estos planes'}</h4>
          <ul className="op-planes">
            {abren.map((p, i) => (
              <li key={p.codigo}>
                <button type="button" className={i ? '' : 'es-primero'} onClick={() => elegir(p.codigo)}>
                  <span className="op-nombre"><b>{p.nombre}</b>{p.valor && p.valor !== 'SI' && <small>{leerPermiso(clave, nombre, p.valor)}</small>}</span>
                  <span className="op-precio"><b>{montoCLP(p.mensualidad)}</b><small>al mes, IVA incluido</small></span>
                  <ComisionGrande porcentaje={perfil.planes.find((x) => x.codigo === p.codigo)?.comision} chica />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" className="vp-boton op-elegir" onClick={() => elegir(abren[0].codigo)}>Elegir el {abren[0].nombre} <ArrowRight size={18} aria-hidden="true" /></button>
          <p className="op-nota">Antes de confirmar ves cuánto pagas hoy y cada mes.</p>
          <Link className="vp-enlace" to={compararPlanesPath()} onClick={() => onCerrar?.()}>Comparar todos los planes</Link>
        </>
      )}
      {onCerrar && <button type="button" className="vp-enlace" onClick={onCerrar}>Ahora no</button>}
    </div>
  );
  return onCerrar ? <HojaVista titulo={nombre} bajada={descripcion} className="op-hoja" onCerrar={onCerrar}>{cuerpo}</HojaVista> : cuerpo;
}
