import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { usePerfilCalendario } from '../../hooks/useCalendarioCuenta';

const PanelCalendario = lazy(() => import('./PanelCalendario'));

/** Se monta una sola vez, sobre todas las rutas: escucha a `abrirCalendario` y despliega el panel. */
export default function CalendarioCuenta() {
  const perfil = usePerfilCalendario();
  const { pathname } = useLocation();
  const [abierto, setAbierto] = useState(null); // { fecha, ancla }
  useEffect(() => {
    const abrir = (event) => setAbierto(event.detail || {});
    window.addEventListener('repuestop:calendario', abrir);
    return () => window.removeEventListener('repuestop:calendario', abrir);
  }, []);
  // Ir a otra página (un enlace del panel o el «atrás» del navegador) lo cierra.
  useEffect(() => setAbierto(null), [pathname]);
  const cerrar = useCallback(() => setAbierto(null), []);
  if (!perfil || !abierto) return null;
  return <Suspense fallback={null}><PanelCalendario perfil={perfil} fecha={abierto.fecha} ancla={abierto.ancla} onCerrar={cerrar} /></Suspense>;
}
