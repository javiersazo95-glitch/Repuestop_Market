import React from 'react';
import { ArrowRight, Check, Clock3 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useMarketplace } from '../../context/MarketplaceContext';
import { PLANES_PROXIMOS, esMuestra } from '../../data/planesProximos';
import { useAutomotora } from '../../hooks/useAutomotora';
import { useDocumentTitle } from '../../routes/useDocumentTitle';
import { montoCLP } from '../../utils/activacionTienda';
import { RepuestinAvatar } from '../assistant/AssistantBits';
import PlanesPortada from '../planes/PlanesPortada';
import RepuestinDice from '../planes/RepuestinDice';
import BeneficiosPestanas from './BeneficiosPestanas';
import '../../styles/planes.css';

/** Planes de Automotora y de Garage: hoy muestran lo que se puede hacer; precios y detalle salen de `planesProximos.js`. */
export default function PlanesProximos({ clave }) {
  const perfil = PLANES_PROXIMOS[clave];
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
  const muestra = esMuestra(perfil);

  return (
    <main className="pl">
      <PlanesPortada perfil={perfil} vista={perfil} cta={cta} onCta={sinCta ? null : alCta} />
      <BeneficiosPestanas activa={clave} />

      <section className="pl-planes" id="planes" aria-labelledby="pl-planes">
        <div className="pl-ancho">
          <h2 id="pl-planes">{perfil.funcionesTitulo}</h2>
          <div className={`pl-pronto ${perfil.planes.length > 1 ? 'son-varios' : ''}`}>
            <ul className="pl-funciones">
              {perfil.funciones.map(({ Icono, tono, titulo, texto }) => (
                <li key={titulo} style={{ '--tono': tono }}><i><Icono size={27} aria-hidden="true" /></i><p><b>{titulo}</b>{texto}</p></li>
              ))}
            </ul>
            <div className="pl-pronto-planes">
              {perfil.planes.map((plan) => (
                <article key={plan.codigo} className={`pl-plan is-${clave} ${plan.destacado ? 'is-destacada' : ''}`}>
                  {plan.destacado && <p className="pl-cinta"><RepuestinAvatar size={74} /><span>{plan.precio == null ? 'Muy pronto' : 'Recomendado'}</span></p>}
                  <header><div><h3>{plan.nombre}</h3><small>{plan.lema}</small></div></header>
                  {plan.precio == null
                    ? <div className="pl-precio es-pronto"><strong>Precio pronto</strong><span>Estamos definiendo el valor de este plan.</span></div>
                    : <div className="pl-precio"><strong>{montoCLP(plan.precio)}</strong><span>al mes, IVA incluido</span></div>}
                  <div className="pl-incluye"><h4>Incluye:</h4><ul>{plan.incluye.map((t) => <li key={t}><Check size={17} strokeWidth={3} aria-hidden="true" />{t}</li>)}</ul></div>
                  {!sinCta && <button type="button" className="pl-boton" onClick={alCta}>{cta} <ArrowRight size={18} aria-hidden="true" /></button>}
                </article>
              ))}
            </div>
          </div>
          {muestra && <p className="pl-nota"><Clock3 size={16} aria-hidden="true" /> <b>Esto es una muestra.</b> El precio y lo que trae cada plan se publicarán en esta misma página.</p>}
        </div>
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
