import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CirclePlay } from 'lucide-react';
import { pasosDelPlan } from '../../utils/explicacionPlan';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import { HojaVista } from '../vista';
import AnimacionPermiso from './AnimacionPermiso';
import '../../styles/candado-plan.css';

/** Repuestín cuenta el plan función por función: qué hace, con su animación, y al final el botón de la tarjeta. */
function VentanaExplicacion({ perfil, indice, accion, pasos, inicial, onCerrar }) {
  const [paso, setPaso] = useState(inicial);
  const plan = perfil.planes[indice];
  // Los planes se releen del servidor con la ventana abierta: puede quedar con menos pasos.
  const actual = Math.min(paso, pasos.length - 1);
  const { titulo, detalle, animacion } = pasos[actual];
  const ultimo = actual === pasos.length - 1;
  const seguir = () => {
    if (!ultimo) { setPaso(actual + 1); return; }
    onCerrar();
    accion?.alTocar();
  };
  const pie = (
    <>
      {/* No se quita en el primero: quien navega con el teclado perdería el foco. */}
      <button type="button" className="vp-boton is-suave" aria-disabled={!actual} onClick={() => setPaso(Math.max(0, actual - 1))}><ArrowLeft size={18} aria-hidden="true" /> Anterior</button>
      <button type="button" className="vp-boton" onClick={seguir}>{!ultimo ? 'Siguiente' : accion ? accion.texto : 'Entendido'} {(!ultimo || accion) && <ArrowRight size={18} aria-hidden="true" />}</button>
    </>
  );
  return (
    <HojaVista titulo={`Plan ${plan.nombre}${plan.pronto ? ' (disponible pronto)' : ''}`} bajada={`${actual + 1} de ${pasos.length}`} className="pe-hoja" pie={pie} onCerrar={onCerrar}>
      <div className="op">
        <AnimacionPermiso animacion={animacion} />
        <div className="op-textos pe-textos" aria-live="polite">
          <h2>{titulo}</h2>
          <p>{detalle}</p>
          {ultimo && indice > 0 && <p><b>También incluye todo lo del plan {perfil.planes[indice - 1].nombre}.</b></p>}
        </div>
      </div>
    </HojaVista>
  );
}

/**
 * La explicación de un plan para su tarjeta: `explicar(clave)` abre la ventana en esa función (nada si no tiene animación,
 * y ahí la tarjeta la muestra sin poder tocarse), `boton` la abre desde el principio y `ventana` va una vez en la tarjeta.
 */
export function useExplicacionPlan({ perfil, indice, accion }) {
  const [inicial, setInicial] = useState(null);
  const pasos = pasosDelPlan(perfil, indice);
  const explicar = (clave) => {
    const paso = pasos.findIndex((p) => p.clave === clave);
    return paso < 0 ? undefined : () => setInicial(paso);
  };
  const boton = pasos.length > 0 && (
    <button type="button" className="pe-boton" aria-label={`Repuestín te explica el plan ${perfil.planes[indice].nombre}`} onClick={() => setInicial(0)}>
      <RepuestinAvatar size={36} /><span><b>Repuestín te explica</b><small>Toca una función o velas todas</small></span><CirclePlay size={22} aria-hidden="true" />
    </button>
  );
  const ventana = inicial != null && pasos.length > 0
    && <VentanaExplicacion perfil={perfil} indice={indice} accion={accion} pasos={pasos} inicial={inicial} onCerrar={() => setInicial(null)} />;
  return { explicar, boton, ventana };
}

/** Deja tocar una función de la tarjeta: cubre a su contenedor, que lleva la clase `pe-toca`. Sin `alTocar` no pone nada. */
export function BotonExplicar({ nombre, alTocar }) {
  return alTocar ? <button type="button" className="pe-cubre" aria-label={`Repuestín te explica: ${nombre}`} onClick={alTocar}><CirclePlay size={20} aria-hidden="true" /></button> : null;
}
