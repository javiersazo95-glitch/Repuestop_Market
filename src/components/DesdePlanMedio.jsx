import React from 'react';
import { Link } from 'react-router-dom';

/** Lo que el plan de la tienda no incluye: se dice desde cuál está y dónde cambiarlo. */
export default function DesdePlanMedio() {
  return <p>Disponible desde el plan Medio. <Link to="/activar-tienda">Cambiar de plan</Link></p>;
}
