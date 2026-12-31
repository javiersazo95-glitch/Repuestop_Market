import React from 'react';
import { ArrowRight, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { usePlanAutomotora } from '../../hooks/usePlanGarage';
import { compararPlanesPath, elegirPlanTiendaPath, pagarPlanGaragePath, pagarPlanTallerPath, profilePath, ROUTES } from '../../routes/paths';
import { fechaLarga, montoCLP } from '../../utils/activacionTienda';
import { beneficiosPlanGarage, comoSeguir, enDiasGratis, planCompletoDesde } from '../../utils/planGarage';
import { esPlanGratis, leerPermiso, permisoPublico } from '../../utils/planesServidor';
import { abrirTiendita } from '../tiendita/Tiendita';
import { HojaVista } from '../vista';
import AnimacionPermiso from './AnimacionPermiso';
import ComisionGrande from './ComisionGrande';
import '../../styles/candado-plan.css';

/** Dónde se contrata el plan elegido de cada perfil. */
const ELEGIR = { tiendas: elegirPlanTiendaPath, talleres: pagarPlanTallerPath, automotora: pagarPlanGaragePath, garage: pagarPlanGaragePath };

/** Lo que una automotora en revisión no puede todavía: sumar autos o usar su Garage. */
const DE_FLOTA = ['garage.acceso', 'flota.max', 'vehiculos.max'];

/** Sin lo que responde el servidor, los planes que traen esa función según «Planes y precios». */
function desdeLosPlanes(clave, { planes, filas, medida }) {
  const fila = filas.find((f) => f.permiso === clave);
  const valorDe = (p, i) => (medida.clave === clave ? (p.tope == null ? 'SIN_LIMITE' : p.tope || null) : fila?.valores[i]);
  return planes.flatMap((p, i) => {
    const valor = valorDe(p, i);
    return p.precio > 0 && !p.pronto && valor != null ? [{ codigo: p.codigo, nombre: p.nombre, mensualidad: p.precio, valor: valor === true ? 'SI' : String(valor) }] : [];
  });
}

/**
 * Qué hace la función (Repuestín lo muestra), y los planes que la traen, del más barato al más caro; los de tiendas con su
 * comisión en grande. Con `onCerrar` es la ventana del candado; sin él, el bloque de una vista que el plan no incluye. `mensaje`
 * es lo que respondió el servidor: «Tu plan Básico permite hasta 2 repuestos promocionados a la vez». `children`: algo propio de
 * la vista, antes de los planes.
 */
export default function OfertaPermiso({ clave: pedida, mensaje, onCerrar, children }) {
  const ir = useNavigate();
  const { permiso, plan, clave: suPerfil, porAprobar } = usePermisosCuenta();
  const perfil = usePerfilPlanes(suPerfil);
  const automotora = usePlanAutomotora().plan;
  const { detalle, extra, permiso: clave = pedida } = comoSeguir(pedida);
  const suyo = permiso(clave);
  const publico = permisoPublico(clave, suPerfil);
  const nombre = suyo?.nombre ?? publico?.nombre ?? 'Esta función';
  const descripcion = suyo?.descripcion ?? publico?.descripcion ?? '';
  const leer = (valor) => leerPermiso(clave, nombre, valor, perfil.perfilServidor);
  // En los días gratis de una automotora, otro plan no da más autos ni informes hasta el primer cobro.
  const enPrueba = ['autos.max', 'informes.mes'].includes(clave) && enDiasGratis(automotora);
  const desde = enPrueba ? planCompletoDesde(automotora) : '';
  const abren = enPrueba || porAprobar ? [] : suyo?.abreEn ?? desdeLosPlanes(clave, perfil);
  // Un tope o una espera no es «no lo incluye»: se dice lo que trae hoy.
  const hoy = !plan?.planNombre ? '' : suyo?.permitido && suyo.valor ? `Con tu plan ${plan.planNombre}: ${leer(suyo.valor)}.` : `Tu plan ${plan.planNombre} no lo incluye.`;
  const seguir = porAprobar ? DE_FLOTA.includes(clave) ? 'Podrás agregar autos a tu flota cuando aprobemos tu cuenta.' : 'Podrás hacerlo cuando aprobemos tu cuenta de automotora.'
    : enPrueba ? desde ? `Desde el ${fechaLarga(desde)} tu plan trae ${beneficiosPlanGarage(automotora.planCodigo, [clave])[0]}.` : 'En tus días gratis el tope es el mismo con cualquier plan.'
    : mensaje && detalle;
  const llevar = (ruta) => { onCerrar?.(); ir(ruta); };
  const elegir = (codigo) => llevar(ELEGIR[suPerfil](codigo));
  // Lo suelto de la Tiendita se suma a un plan pagado.
  const sumar = mensaje && !porAprobar && extra && plan?.planCodigo && !esPlanGratis(plan.planCodigo);

  const cuerpo = (
    <div className="op">
      <AnimacionPermiso animacion={suyo?.animacion ?? publico?.animacion ?? ''} />
      {!onCerrar && <div className="op-textos"><h2>{nombre}</h2><p>{descripcion}</p></div>}
      {(mensaje || hoy) && !porAprobar && <p className="op-aviso"><Lock size={18} aria-hidden="true" /> {mensaje || hoy}</p>}
      {seguir && <p>{seguir}</p>}
      {children}
      {porAprobar && <button type="button" className="vp-boton op-elegir" onClick={() => llevar(profilePath('mi_automotora'))}>Ver mi solicitud <ArrowRight size={18} aria-hidden="true" /></button>}
      {abren.length > 0 && (
        <>
          <h4>{suyo?.permitido ? 'Con estos planes tienes más' : abren.length === 1 ? 'Lo tienes con este plan' : 'Lo tienes con estos planes'}</h4>
          <ul className="op-planes">
            {abren.map((p, i) => (
              <li key={p.codigo}>
                <button type="button" className={i ? '' : 'es-primero'} onClick={() => elegir(p.codigo)}>
                  <span className="op-nombre"><b>{p.nombre}</b>{p.valor && p.valor !== 'SI' && <small>{leer(p.valor)}</small>}</span>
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
      {sumar && <button type="button" className="vp-boton is-suave" onClick={() => { onCerrar?.(); if (!abrirTiendita('extras')) ir(profilePath('planes')); }}>{extra}</button>}
      {pedida === 'vehiculos.pausa' && <button type="button" className="vp-boton is-suave" onClick={() => llevar(ROUTES.garagePlan)}>Cambiar el auto activo</button>}
      {onCerrar && <button type="button" className="vp-enlace" onClick={onCerrar}>Ahora no</button>}
    </div>
  );
  return onCerrar ? <HojaVista titulo={nombre} bajada={descripcion} className="op-hoja" onCerrar={onCerrar}>{cuerpo}</HojaVista> : cuerpo;
}
