import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROUTES } from '../routes/paths';

/** /beneficios abre en la pestaña de tiendas; desde ahí se cambia a la de talleres. */
export default function BeneficiosPage() {
  const { search } = useLocation();
  return <Navigate to={ROUTES.benefitsStores + search} replace />;
}
