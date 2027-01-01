import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useContador, usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { abrirCandado } from '../../utils/permisosTienda';
import Candado from './Candado';
import '../../styles/candado-plan.css';

const CERCA = 0.8;

/**
 * Cuánto queda de algo que el plan cuenta: «Te quedan 3 de 8 informes este mes». Va arriba de donde se usa. Si el plan no lo trae
 * muestra el candado; sin tope no aparece. `chico`: una sola línea, para el encabezado de una lista.
 */
export default function Contador({ clave, chico = false }) {
  const { permitido, permiso } = usePermisosCuenta();
  const cupo = useContador(clave);
  if (!permitido(clave)) {
    return <button type="button" className="ctd es-cerrado" onClick={() => abrirCandado(clave)}><span>Tu plan no incluye «{permiso(clave)?.nombre ?? 'esta función'}»</span><Candado clave={clave} /></button>;
  }
  if (!cupo) return null;
  const parte = cupo.usados / cupo.maximo;
  const nota = [cupo.renueva, cupo.comprado].filter(Boolean).join(' · ');
  return (
    <div className={`ctd ${chico ? 'es-chico' : ''} ${cupo.lleno ? 'es-lleno' : parte >= CERCA ? 'es-cerca' : ''}`}>
      <p><b>{cupo.texto}</b>{parte >= CERCA && permiso(clave)?.abreEn?.length > 0 && <button type="button" className="vp-enlace" onClick={() => abrirCandado(clave, cupo.lleno ? `${cupo.texto}.` : undefined)}>Tener más <ArrowRight size={14} aria-hidden="true" /></button>}</p>
      <i role="progressbar" aria-valuenow={cupo.usados} aria-valuemin={0} aria-valuemax={cupo.maximo} aria-label={cupo.texto}><span style={{ width: `${Math.min(100, parte * 100)}%` }} /></i>
      {!chico && nota && <small>{nota}</small>}
    </div>
  );
}
