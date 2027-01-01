import React from 'react';
import { Crown } from 'lucide-react';
import ExtraPlanes from '../tiendita/ExtraPlanes';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useMiPlan } from '../../hooks/useMiPlan';
import { PLANES_DE_CUENTA } from '../../data/planes';
import { useCuentaConPlan } from '../../hooks/useCuentaConPlan';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { useAutomotora } from '../../hooks/useAutomotora';
import { usePermisosCuenta } from '../../hooks/usePermisosCuenta';
import { usePlanAutomotora, usePlanGarage } from '../../hooks/usePlanGarage';
import { elegirPlanTiendaPath, pagarPlanGaragePath, pagarPlanTallerPath, ROUTES } from '../../routes/paths';
import { avisoPrestado } from '../../utils/cupos';
import { VistaPerfil, usePerfil } from '../vista';
import PremiosTaller from '../workshop/PremiosTaller';
import CatalogoPlanes from './CatalogoPlanes';
import ResumenPlan from './ResumenPlan';
import { resumenGratis } from '../../utils/resumenPlan';
import { loQueIncluye } from '../../utils/planesPerfil';

/**
 * «Planes y precios» dentro de la cuenta: los planes de su perfil. Quien ya tiene uno pasa directo a «Mi plan» y llega aquí solo para
 * compararlos (`?comparar=1`). Contratar o cambiar se hace en «Mi plan». Para el taller es
 * también la entrada de «Mi plan» mientras no tiene uno: los planes van primero y cada uno lleva directo a su pago.
 */
export default function PlanesCuenta() {
  const navigate = useNavigate();
  const perfilCuenta = usePerfil();
  const cuenta = useCuentaConPlan();
  const perfil = usePerfilPlanes(PLANES_DE_CUENTA[perfilCuenta], { actual: cuenta?.plan });
  const delGarage = usePlanGarage();
  const deAutomotora = usePlanAutomotora();
  const { aprobada } = useAutomotora();
  const mio = useMiPlan();
  const [params] = useSearchParams();
  const esAutomotora = perfil.clave === 'automotora';
  const garage = esAutomotora ? deAutomotora : delGarage;
  const garagePagado = garage.plan?.periodicidad != null;
  const esGarage = perfil.clave === 'garage';
  const esTaller = perfil.clave === 'talleres';
  const { plan: permisos } = usePermisosCuenta();
  const sinPlan = Boolean(esTaller && cuenta?.sinPlan);
  // Quien no paga un plan está en el Gratis de su perfil.
  const actual = esGarage ? garage.plan?.planCodigo || 'GARAGE_BASICO' : esAutomotora ? garage.plan && (garage.plan.planCodigo || 'AUTOMOTORA_GRATIS') : cuenta?.plan;
  const nombreActual = perfil.planes.find((p) => p.codigo === actual)?.nombre;
  const irMiPlan = () => navigate(esGarage || esAutomotora ? ROUTES.garagePlan : cuenta.ruta);

  if (mio && !params.has('comparar')) return <Navigate to={mio.ruta} replace />;

  const accionDe = (plan, servidor, _fallo, anual) => {
    // Elige su plan cuando su solicitud está aprobada.
    if (esAutomotora && !aprobada) return { texto: 'Al aprobar tu automotora' };
    // El Gratis no se contrata: se vuelve a él al cancelar en «Mi plan».
    if (perfil.clave !== 'tiendas' && !plan.precio) {
      return garagePagado || cuenta?.conPlan ? { texto: 'Pasar al Gratis', alTocar: irMiPlan } : plan.codigo === actual && { texto: prestado ? 'El que tendrás después' : 'Es el que usas hoy' };
    }
    if (esGarage || esAutomotora) {
      if (garagePagado && plan.codigo === actual) return { texto: 'Ver mi plan', alTocar: irMiPlan };
      if (!servidor?.disponible) return null;
      return { texto: garagePagado ? `Cambiar al ${plan.nombre}` : `Elegir ${plan.nombre}`, alTocar: () => navigate(pagarPlanGaragePath(plan.codigo, anual)) };
    }
    if (!cuenta?.puedeCambiar) return esTaller && !cuenta?.cargando ? null : false;
    if (plan.codigo === actual) return { texto: 'Ver mi plan', alTocar: irMiPlan };
    if (!servidor?.disponible) return null;
    if (esTaller) return { texto: sinPlan ? `Suscribirme al ${plan.nombre}` : `Cambiar al ${plan.nombre}`, alTocar: () => navigate(pagarPlanTallerPath(plan.codigo)) };
    // Subir, bajar o contratar se confirma en «Mi plan», con lo que se paga a la vista.
    if (!plan.precio && !cuenta.conPlan) return { texto: 'Partir gratis', alTocar: irMiPlan };
    return { texto: !plan.precio ? 'Pasar al Gratis' : `${cuenta.conPlan ? 'Cambiar al' : 'Elegir el'} ${plan.nombre}`, alTocar: () => navigate(elegirPlanTiendaPath(plan.codigo)) };
  };

  const prestado = avisoPrestado(permisos);
  const consejo = prestado || (nombreActual ? `Hoy tienes el plan ${nombreActual}. Mueve la barra y te digo cuál te conviene.`
      : 'Mueve la barra y te digo qué plan te conviene.');

  return (
    <VistaPerfil vista="planes" icono={Crown} titulo={sinPlan ? 'Elige tu plan' : 'Planes y precios'} bajada={`${perfil.tituloPlanes}.`.replace('..', '.')}
      accion={(garagePagado || (cuenta?.puedeCambiar && !sinPlan)) && <button type="button" className="vp-boton" onClick={irMiPlan}>Ver mi plan</button>}
      consejo={{ texto: consejo }}>
      {!esTaller && <ExtraPlanes />}
      {sinPlan && !prestado && actual && <ResumenPlan resumen={resumenGratis()} incluye={loQueIncluye(perfil, actual)} />}
      <div className="pl es-cuenta">
        {/* El mes gratis se ofrece solo si el servidor lo confirma: el taller no paga nada al activar y la tienda contrata su primer plan. */}
        <CatalogoPlanes perfil={perfil} actual={prestado ? null : actual} tarjetasPrimero={esTaller} accionDe={accionDe}
          esCuenta={esAutomotora ? garage.plan != null && !garage.plan.automotora?.pruebaDias : esTaller ? !cuenta?.mesGratis : perfil.clave === 'tiendas' && !cuenta?.primerPlan} />
      </div>
      {sinPlan && <PremiosTaller conDias />}
      <ExtraPlanes compacta={!esTaller} />
    </VistaPerfil>
  );
}
