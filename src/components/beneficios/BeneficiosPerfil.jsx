import React from 'react';
import { ArrowRight, Check, ChevronDown, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CIERRES, REPUESTIN_SALUDA } from '../../data/repuestinPlanes';
import { PLANES_PERFIL } from '../../data/planes';
import { useCuentaConPlan } from '../../hooks/useCuentaConPlan';
import { usePerfilPlanes } from '../../hooks/usePerfilPlanes';
import { elegirPlanTiendaPath, pagarPlanTallerPath } from '../../routes/paths';
import CatalogoPlanes from '../planes/CatalogoPlanes';
import PlanesCalculadora from '../planes/PlanesCalculadora';
import PlanesPortada from '../planes/PlanesPortada';
import RepuestinDice from '../planes/RepuestinDice';
import BeneficiosPestanas from './BeneficiosPestanas';
import '../../styles/planes.css';

/**
 * Página de planes de un perfil, la que abre «Planes» en el inicio y la que se enlaza desde la publicidad. Quien ya
 * tiene una cuenta de este perfil va a «Mi plan» en vez de registrarse de nuevo.
 */
export default function BeneficiosPerfil({ perfil, onCta, onElegir }) {
  const navigate = useNavigate();
  const cuentaConPlan = useCuentaConPlan();
  const cuenta = cuentaConPlan?.clave === perfil.clave ? cuentaConPlan : null;
  const esTienda = perfil.clave === 'tiendas';
  // Los de tiendas salen del servidor; los de talleres, de su copia.
  const deTiendas = usePerfilPlanes('tiendas', { actual: cuenta?.plan });
  const vista = esTienda ? deTiendas : PLANES_PERFIL[perfil.clave];
  const cta = cuenta ? (cuenta.sinPlan ? 'Elegir mi plan' : 'Ver mi plan') : perfil.cta;
  const alCta = cuenta ? () => navigate(cuenta.ruta) : onCta;

  const accionDe = (plan, servidor, fallo) => {
    if (cuenta && !cuenta.puedeCambiar) return false;
    if (!cuenta && fallo) return { texto: perfil.cta, alTocar: onCta };
    if (cuenta?.sinPlan) return servidor?.disponible ? { texto: `Elegir ${plan.nombre}`, alTocar: () => navigate(pagarPlanTallerPath(plan.codigo)) } : null;
    if (cuenta && esTienda) {
      if (plan.codigo === cuenta.plan) return { texto: 'Ver mi plan', alTocar: alCta };
      return servidor?.disponible ? { texto: `${cuenta.conPlan ? 'Cambiar al' : 'Elegir el'} ${plan.nombre}`, alTocar: () => navigate(elegirPlanTiendaPath(plan.codigo)) } : null;
    }
    if (cuenta) return ((plan.codigo === cuenta.plan || servidor?.disponible)) ? { texto: plan.codigo === cuenta.plan ? 'Ver mi plan' : 'Cambiar en Mi plan', alTocar: alCta } : null;
    return servidor?.disponible ? { texto: plan.precio ? `Elegir ${plan.nombre}` : 'Partir gratis', alTocar: () => onElegir(plan.codigo) } : null;
  };

  return (
    <main className="pl">
      <PlanesPortada perfil={perfil} vista={vista} cta={cta} onCta={alCta} />
      <BeneficiosPestanas activa={perfil.clave} />
      <section className="pl-planes" id="planes" aria-labelledby="pl-planes">
        <div className="pl-ancho">
          <h2 id="pl-planes">{vista.tituloPlanes}</h2>
          <CatalogoPlanes key={vista.clave} perfil={vista} actual={cuenta?.plan} esCuenta={Boolean(cuenta) && !cuenta.primerPlan} accionDe={accionDe} />
        </div>
      </section>

      <section className="pl-ancho pl-seccion" aria-labelledby="pl-ventajas">
        <h2 id="pl-ventajas">{vista.ventajasTitulo}</h2>
        <ul className="pl-ventajas">
          {vista.ventajas.map(({ Icono, tono, titulo, texto }) => (
            <li key={titulo} style={{ '--tono': tono }}>
              <i><Icono size={30} aria-hidden="true" /></i>
              <p><b>{titulo}</b>{texto}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="pl-ancho pl-seccion" id="pasos" aria-labelledby="pl-pasos">
        <h2 id="pl-pasos">{perfil.pasosTitulo}</h2>
        <ol className="pl-pasos">
          {perfil.pasos.map((paso, i) => (
            <li key={paso.titulo}>
              <span aria-hidden="true">{i + 1}</span>
              <h3>{paso.titulo}</h3>
              <p>{paso.texto}</p>
            </li>
          ))}
        </ol>
        {vista.local && (
          <div className="pl-local">
            <img src={vista.local} alt="Un mecánico revisa el motor de un auto en su taller" loading="lazy" />
            <img src={REPUESTIN_SALUDA} alt="" loading="lazy" />
          </div>
        )}
      </section>

      {esTienda && <PlanesCalculadora />}

      <section className="pl-ancho pl-seccion" aria-labelledby="pl-para">
        <h2 id="pl-para">¿Es para ti?</h2>
        <div className="pl-para">
          <div className="is-si">
            <h3>Sí, es para</h3>
            <ul>{perfil.paraQuien.map((t) => <li key={t}><Check size={18} strokeWidth={3} aria-hidden="true" />{t}</li>)}</ul>
          </div>
          <div className="is-no">
            <h3>Todavía no</h3>
            <ul>{perfil.noConviene.map((t) => <li key={t}><X size={18} strokeWidth={3} aria-hidden="true" />{t}</li>)}</ul>
          </div>
        </div>
      </section>

      <section className="pl-ancho pl-seccion" aria-labelledby="pl-preguntas">
        <h2 id="pl-preguntas">Preguntas frecuentes</h2>
        <div className="pl-faq">
          {perfil.preguntas.map(([q, a]) => (
            <details key={q}><summary>{q}<ChevronDown size={20} aria-hidden="true" /></summary><p>{a}</p></details>
          ))}
        </div>
      </section>

      <section className="pl-ancho pl-seccion" aria-labelledby="pl-cierre">
        <div className="pl-cierre">
          <RepuestinDice size={132} texto={cuenta ? 'Revisa tu plan y sigamos creciendo. ¡Yo te acompaño!' : CIERRES[perfil.clave]} />
          <div>
            <h2 id="pl-cierre">{perfil.cierre}</h2>
            <button type="button" className="pl-boton" onClick={alCta}>{cta} <ArrowRight size={20} aria-hidden="true" /></button>
          </div>
        </div>
      </section>
    </main>
  );
}
