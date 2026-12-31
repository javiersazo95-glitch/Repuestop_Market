import React, { lazy, Suspense, useEffect } from 'react';
import { matchPath, Navigate, useLocation, useParams } from 'react-router-dom';
import { FUNCIONES, funcionSinPlan } from '../components/garage/funciones';
import { profilePath, ROUTES } from '../routes/paths';
import { useDocumentTitle, useNoIndex } from '../routes/useDocumentTitle';
import PanelAuto from '../components/garage/PanelAuto';
import { Cargando } from '../components/vista';
import CandadoPantalla from '../components/planes/CandadoPantalla';
import PuertaGarage from '../components/garage/PuertaGarage';
import { usePermisosCuenta } from '../hooks/usePermisosCuenta';
import { permisoMirarGarage } from '../utils/permisosTienda';
import '../styles/zona-comunidad.css';
import useTieneGarage from '../hooks/useTieneGarage';
import { recordarAutoEnUso } from '../hooks/useAutosDelComprador';
import { useAuth } from '../context/AuthContext';
import { useAnchoMinimo } from '../hooks/useAnchoMinimo';
import { VISTAS_GARAGE } from '../components/movil/garage/vistas';

const APARTE = [
  [ROUTES.garageConsult, 'Consultar un Garage', lazy(() => import('../components/garage/Consultar'))],
  [ROUTES.garageTips, 'Consejos del mecánico', lazy(() => import('../components/garage/Consejos'))],
  [ROUTES.garageReceive, 'Recibir un auto', lazy(() => import('../components/garage/Recibir'))],
  [ROUTES.garageReports, 'Informes de otros autos', lazy(() => import('../components/garage/Informes'))],
  [ROUTES.garageDiagnosis, 'Diagnóstico del taller', lazy(() => import('../components/garage/Diagnostico'))],
  [ROUTES.garageShared, 'Garage compartido', lazy(() => import('../components/garage/Compartido'))],
];
const Ficha = lazy(() => import('../components/garage/FichaAuto'));

/** Todo lo de `/garage`: la ficha del auto, cada una de sus funciones y las vistas sin auto propio. */
export default function GaragePage() {
  const { pathname, search } = useLocation();
  const tieneGarage = useTieneGarage();
  const celular = !useAnchoMinimo(769);
  const { id, funcion, token } = useParams();
  const aparte = APARTE.find(([ruta]) => matchPath({ path: ruta, end: true }, pathname));
  const Funcion = funcion ? FUNCIONES[funcion] : null;
  useDocumentTitle(aparte?.[1] || Funcion?.titulo || 'Mi auto');
  const { user } = useAuth();
  const { clave, permitido } = usePermisosCuenta();
  const usuarioId = user?.userId ?? user?.id;
  // El auto que abre queda «en uso»: viene puesto en el catálogo, las citas y las fallas (como en la app).
  useEffect(() => {
    if (!aparte && tieneGarage && /^\d+$/.test(String(id || ''))) recordarAutoEnUso(usuarioId, Number(id));
  }, [aparte, tieneGarage, id, usuarioId]);
  useNoIndex();

  // La tienda y el taller no tienen Garage propio: solo miran el de otro.
  if (!tieneGarage && (!aparte || [ROUTES.garageReceive, ROUTES.garageTips, ROUTES.garageReports].includes(aparte[0]))) return <Navigate to={ROUTES.garageConsult} replace />;
  if (!aparte && !/^\d+$/.test(id)) return <Navigate to={profilePath('garage')} replace />;
  if (!aparte && funcion && !Funcion) return <Navigate to={`/garage/${id}`} replace />;
  const Vista = aparte?.[2] || Funcion?.Vista || Ficha;
  // En el celular cada vista es la de la app, con su propia barra; mientras una no exista, va la de siempre.
  const Movil = celular && VISTAS_GARAGE[aparte ? aparte[0] : funcion || 'ficha'];
  // Lo propio se abre con el plan Garage; mirar el de otro depende del plan solo si quien mira es un negocio. Un código que le
  // dieron a una automotora no gasta sus consultas: lo revisa el servidor.
  const permisoAjeno = aparte?.[0] === ROUTES.garageConsult ? permisoMirarGarage(clave) : aparte?.[0] === ROUTES.garageShared ? 'garage.clientes' : null;
  // Recibir un auto, entregarlo o decidir quién lo ve no pide plan.
  const propio = aparte ? aparte[0] === ROUTES.garageTips : !funcionSinPlan(funcion, new URLSearchParams(search).get('ver'));
  const conPlan = (contenido) => (permisoAjeno ? <CandadoPantalla clave={permisoAjeno}>{contenido}</CandadoPantalla> : propio ? <PuertaGarage>{contenido}</PuertaGarage> : contenido);
  if (Movil) return <main>{conPlan(<Suspense fallback={<div className="ap-espera" />}><Movil key={`${id}-${funcion || ''}`} id={id ? Number(id) : undefined} token={token} /></Suspense>)}</main>;
  const vista = conPlan(<Suspense fallback={<div className="vp"><Cargando /></div>}><Vista key={`${id}-${funcion || ''}`} id={id ? Number(id) : undefined} token={token} /></Suspense>);
  const conPanel = !aparte && funcion !== 'bienvenida' && permitido('garage.acceso');
  return (
    <main className="zc">
      <div className={`zc-ancho zc-vista ${conPanel ? 'is-panel' : ''}`}>{conPanel ? <PanelAuto id={Number(id)} activa={funcion}>{vista}</PanelAuto> : vista}</div>
    </main>
  );
}
