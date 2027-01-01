import React from 'react';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import Candado from '../planes/Candado';

/** Donde irían los autos de su Garage, con el Garage cerrado por su plan: qué ganaría, con su candado. Sin él se escribe a mano. */
export default function NotaGarage({ texto = 'Elige tu auto desde tu Garage, sin escribir la patente' }) {
  const { conCandado, porAprobar } = usePermisosCuenta();
  const { candado, onClick } = conCandado('garage.acceso');
  if (!candado || porAprobar) return null;
  return <button type="button" className="ctd es-cerrado" onClick={onClick}><span>{texto}</span><Candado clave="garage.acceso" /></button>;
}
