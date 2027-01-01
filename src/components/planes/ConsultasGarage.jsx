import React from 'react';
import { useContador } from '../../hooks/usePermisosCuenta';
import Contador from './Contador';

const CLAVE = 'garage.consultas_mes';

/**
 * Las consultas a Garage que le quedan a una automotora, arriba de donde se abre un auto ajeno. `descuenta` falso: ya lo vio este
 * mes y se le dice. A las otras cuentas no se les cuentan, y no se ve.
 */
export default function ConsultasGarage({ descuenta }) {
  const cupo = useContador(CLAVE);
  return <><Contador clave={CLAVE} />{cupo && descuenta === false && <p className="ctd-nota">Ya lo consultaste este mes: no descuenta.</p>}</>;
}

/** Llegó directo a un Garage ajeno por un enlace o un código: antes de abrirlo se le dice cuántas le quedan. */
export function AntesDeEntrar({ onAbrir }) {
  return (
    <section className="vp-caja ctd-puerta">
      <h3>Ver este Garage</h3>
      <ConsultasGarage />
      <p>Abrirlo usa 1 consulta. Si ya lo viste este mes, no descuenta.</p>
      <button type="button" className="vp-boton" onClick={onAbrir}>Abrir el Garage</button>
    </section>
  );
}
