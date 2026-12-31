import React from 'react';
import { Link } from 'react-router-dom';
import { compararPlanesPath } from '../../routes/paths';

/** Un detalle que el plan de la tienda no trae y que no tiene su propia ventana. */
export default function FueraDelPlan() {
  return <p>Tu plan no lo incluye. <Link to={compararPlanesPath()}>Ver los planes</Link></p>;
}
