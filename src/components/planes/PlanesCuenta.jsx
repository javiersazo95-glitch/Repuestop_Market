import React from 'react';
import { Crown } from 'lucide-react';
import ExtraPlanes from '../tiendita/ExtraPlanes';
import { useNavigate } from 'react-router-dom';
import { PLANES_DE_CUENTA, PLANES_PERFIL } from '../../data/planes';
import { useCuentaConPlan } from '../../hooks/useCuentaConPlan';
import { profilePath } from '../../routes/paths';
import { VistaPerfil, usePerfil } from '../vista';
import CatalogoPlanes from './CatalogoPlanes';

/** «Planes y precios» dentro de la cuenta: los planes de su perfil. Contratar o cambiar se hace en «Mi plan». */
export default function PlanesCuenta() {
  const navigate = useNavigate();
  const perfilCuenta = usePerfil();
  const cuenta = useCuentaConPlan();
  const perfil = PLANES_PERFIL[PLANES_DE_CUENTA[perfilCuenta]];
  const esGarage = perfil.clave === 'garage';
  // Mientras no haya planes a la venta, quien usa el Garage está en el Gratis.
  const actual = esGarage ? 'GARAGE_BASICO' : cuenta?.plan;
  const nombreActual = perfil.planes.find((p) => p.codigo === actual)?.nombre;
  const irMiPlan = () => navigate(cuenta.ruta);

  const accionDe = (plan, servidor) => {
    if (esGarage) return { texto: 'Ir a mi Garage', alTocar: () => navigate(profilePath('garage')) };
    if (!cuenta?.puedeCambiar) return false;
    if (plan.codigo === actual) return { texto: 'Ver mi plan', alTocar: irMiPlan };
    return servidor?.disponible ? { texto: `Cambiar al ${plan.nombre}`, alTocar: irMiPlan } : null;
  };

  return (
    <VistaPerfil vista="planes" icono={Crown} titulo="Planes y precios" bajada={`${perfil.tituloPlanes}.`.replace('..', '.')}
      accion={cuenta?.puedeCambiar && <button type="button" className="vp-boton" onClick={irMiPlan}>Ver mi plan</button>}
      consejo={{ texto: nombreActual ? `Hoy tienes el plan ${nombreActual}. Mueve la barra y te digo cuál te conviene.` : 'Mueve la barra y te digo qué plan te conviene.' }}>
      <ExtraPlanes />
      <div className="pl es-cuenta"><CatalogoPlanes perfil={perfil} actual={actual} esCuenta={['tiendas', 'talleres'].includes(perfil.clave)} accionDe={accionDe} /></div>
      <ExtraPlanes compacta />
    </VistaPerfil>
  );
}
