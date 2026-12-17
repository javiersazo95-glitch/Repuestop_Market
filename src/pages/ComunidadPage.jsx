import React, { lazy, Suspense } from 'react';
import { useLocation, useParams, matchPath } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useAnchoMinimo } from '../hooks/useAnchoMinimo';
import { ROUTES } from '../routes/paths';
import { useDocumentTitle, useNoIndex } from '../routes/useDocumentTitle';
import PortadaComunidad from '../components/comunidad/PortadaComunidad';
import ZonaComunidad from '../components/comunidad/ZonaComunidad';
import { Cargando } from '../components/vista';

const VISTAS = [
  [ROUTES.communityPost, 'publicaciones', 'Publicación', lazy(() => import('../components/comunidad/Publicacion')), lazy(() => import('../components/movil/comunidad/Publicacion'))],
  [ROUTES.contests, 'concursos', 'Concursos', lazy(() => import('../components/comunidad/Concursos')), lazy(() => import('../components/movil/comunidad/Concursos'))],
  [ROUTES.contest, 'concursos', 'Concurso', lazy(() => import('../components/comunidad/Concurso')), lazy(() => import('../components/movil/comunidad/Concurso'))],
  [ROUTES.vehicles, 'vehiculos', 'Autos en venta', lazy(() => import('../components/ventas/Vitrina')), lazy(() => import('../components/movil/ventas/Vitrina'))],
  [ROUTES.vehicleSale, 'vehiculos', 'Auto en venta', lazy(() => import('../components/ventas/AvisoVehiculo')), lazy(() => import('../components/movil/ventas/Aviso'))],
  [ROUTES.vehicleGarage, 'vehiculos', 'Garage del auto', lazy(() => import('../components/ventas/VisitaVenta')), lazy(() => import('../components/movil/ventas/Visita'))],
  [ROUTES.offerGarage, 'vehiculos', 'Garage del auto', lazy(() => import('../components/ventas/VisitaVenta').then((m) => ({ default: m.VisitaOferta }))), lazy(() => import('../components/movil/ventas/Visita').then((m) => ({ default: m.VisitaOferta })))],
  [ROUTES.people, 'personas', 'Personas', lazy(() => import('../components/comunidad/Personas')), lazy(() => import('../components/movil/comunidad/Personas'))],
  [ROUTES.person, 'personas', 'Perfil', lazy(() => import('../components/comunidad/Persona')), lazy(() => import('../components/movil/comunidad/Persona'))],
  [ROUTES.community, 'publicaciones', 'Comunidad', lazy(() => import('../components/comunidad/Publicaciones')), lazy(() => import('../components/movil/comunidad/Portada'))],
];

/** Todo lo de `/comunidad`: la misma barra de secciones y, dentro, la vista de la ruta. Sin sesión, la portada. */
export default function ComunidadPage() {
  const { pathname } = useLocation();
  const { id } = useParams();
  const { isLoggedIn, isRestoringSession } = useAuth();
  const celular = !useAnchoMinimo(769);
  const [, seccion, titulo, Vista, Movil] = VISTAS.find(([ruta]) => matchPath({ path: ruta, end: true }, pathname)) || VISTAS.at(-1);
  useDocumentTitle(titulo);
  useNoIndex();

  if (isRestoringSession && celular) return <div className="ap-espera" />;
  if (isRestoringSession) return <ZonaComunidad seccion={seccion}><div className="vp"><Cargando /></div></ZonaComunidad>;
  if (!isLoggedIn) return <PortadaComunidad seccion={seccion} />;
  // En el celular cada vista es la de la app, con su propia barra.
  if (celular) return <main><Suspense fallback={<div className="ap-espera" />}><Movil key={`${titulo}-${id || ''}`} id={id} /></Suspense></main>;
  return (
    <ZonaComunidad seccion={seccion}>
      <Suspense fallback={<div className="vp"><Cargando /></div>}><Vista key={`${titulo}-${id || ''}`} id={id} /></Suspense>
    </ZonaComunidad>
  );
}
