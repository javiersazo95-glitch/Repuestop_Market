import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { useAutomotora } from '../../hooks/useAutomotora';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { usePlanAutomotora, usePlanGarage } from '../../hooks/usePlanGarage';
import { pagarPlanGaragePath } from '../../routes/paths';
import { useDocumentTitle } from '../../routes/useDocumentTitle';
import CatalogoPlanes from '../planes/CatalogoPlanes';
import PlanesPortada from '../planes/PlanesPortada';
import RepuestinDice from '../planes/RepuestinDice';
import BeneficiosPestanas from './BeneficiosPestanas';
import '../../styles/planes.css';

/** Planes de Automotora y de Garage: sus precios, lo que trae cada uno y lo que se puede hacer. */
export default function PlanesProximos({ clave }) {
  const perfil = usePerfilPlanes(clave);
  const garage = usePlanGarage();
  const automotora = usePlanAutomotora();
  const { plan: miPlan, activo: enVenta } = clave === 'automotora' ? automotora : garage;
  useDocumentTitle(clave === 'automotora' ? 'Planes para automotoras' : 'Planes de Garage');
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const { esAutomotora } = useAutomotora();
  const { openAuthModal } = useMarketplace();
  const tieneCuenta = clave === 'automotora' ? esAutomotora : isLoggedIn && !esAutomotora;
  const cta = tieneCuenta ? perfil.ctaCuenta : perfil.cta;
  const alCta = () => {
    if (tieneCuenta) { navigate(perfil.rutaCuenta); return; }
    openAuthModal({ initialStep: 'select_role', isRegistrationFlow: true, redirectTo: perfil.rutaCuenta, ...(clave === 'automotora' && { selectedRole: 'DEALER' }) });
  };
  // Una cuenta que ya existe no puede registrarse de nuevo como automotora, y la automotora no tiene Garage propio.
  const sinCta = isLoggedIn && !tieneCuenta;

  // Quien ya tiene su cuenta elige el plan aquí mismo; quien no, primero la crea.
  const accionDe = (plan, servidor, _fallo, anual) => {
    if (sinCta) return false;
    if (tieneCuenta && !plan.precio) return false;
    if (!tieneCuenta || !enVenta) return { texto: cta, alTocar: alCta };
    return servidor?.disponible ? { texto: `Elegir ${plan.nombre}`, alTocar: () => navigate(pagarPlanGaragePath(plan.codigo, anual)) } : null;
  };

  return (
    <main className="pl">
      <PlanesPortada perfil={perfil} vista={perfil} cta={cta} onCta={sinCta ? null : alCta} />
      <BeneficiosPestanas activa={clave} />

      <section className="pl-planes" id="planes" aria-labelledby="pl-planes">
        <div className="pl-ancho">
          <h2 id="pl-planes">{perfil.tituloPlanes}</h2>
          <CatalogoPlanes key={clave} perfil={perfil} actual={!tieneCuenta ? null : miPlan?.planCodigo || (clave === 'garage' ? 'GARAGE_BASICO' : 'AUTOMOTORA_GRATIS')}
            esCuenta={clave === 'automotora' && miPlan != null && !miPlan.automotora?.pruebaDias} accionDe={accionDe} />
        </div>
      </section>

      <section className="pl-ancho pl-seccion" aria-labelledby="pl-funciones">
        <h2 id="pl-funciones">{perfil.funcionesTitulo}</h2>
        <ul className="pl-funciones">
          {perfil.funciones.map(({ Icono, tono, titulo, texto }) => (
            <li key={titulo} style={{ '--tono': tono }}><i><Icono size={27} aria-hidden="true" /></i><p><b>{titulo}</b>{texto}</p></li>
          ))}
        </ul>
      </section>

      <section className="pl-ancho pl-seccion" aria-label={cta}>
        <div className="pl-cierre">
          <RepuestinDice size={132} texto={perfil.saludo} />
          <div>
            <h2>{perfil.titulo} {perfil.tituloFuerte}</h2>
            <button type="button" className="pl-boton" onClick={sinCta ? () => navigate('/') : alCta}>{sinCta ? 'Volver al inicio' : cta} <ArrowRight size={20} aria-hidden="true" /></button>
          </div>
        </div>
      </section>
    </main>
  );
}
