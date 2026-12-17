import React, { useState } from 'react';
import { ArrowRight, Check, ChevronDown, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CIERRES, PREGUNTAS, REPUESTIN_SALUDA, comentarPlan, recomendarPlan } from '../../data/repuestinPlanes';
import { VISTAS_PLANES, tipoDe } from '../../data/vistasPlanes';
import { useCuentaConPlan } from '../../hooks/useCuentaConPlan';
import { usePlanesPublicos } from '../../hooks/usePlanesPublicos';
import { montoCLP } from '../../utils/activacionTienda';
import { standardRateLabel } from '../../utils/pricing';
import PlanesAsesor from '../planes/PlanesAsesor';
import PlanesCalculadora from '../planes/PlanesCalculadora';
import PlanesComparar from '../planes/PlanesComparar';
import PlanesPortada from '../planes/PlanesPortada';
import PlanesTarjeta from '../planes/PlanesTarjeta';
import RepuestinDice from '../planes/RepuestinDice';
import BeneficiosPestanas from './BeneficiosPestanas';
import '../../styles/planes.css';

/** Letra chica bajo los planes. La de tiendas usa la implementación y la comisión vigentes. */
function Notas({ esTienda, implementacion, cupo }) {
  if (!esTienda) {
    return (
      <p className="pl-nota">
        <b>Sin inscripción y sin comisión:</b> el cliente te paga directamente a ti. Puedes subir de plan cuando quieras.
      </p>
    );
  }
  return (
    <div className="pl-nota">
      <p>
        {cupo ? <><b>Primeras {cupo} tiendas:</b> además te ayudamos a cargar tu catálogo una vez. </> : null}
        Puedes subir de plan cuando quieras.
      </p>
      <p>
        {cupo ? 'El descuento es sobre la mensualidad. Se paga además' : 'Además de la mensualidad, se paga'} la
        implementación de {montoCLP(implementacion)} una sola vez y {standardRateLabel()} + IVA por cada venta, más el
        procesamiento de pago. Catálogos sobre 50.000 productos se cargan por etapas.
      </p>
    </div>
  );
}

/** Repuestín, las tarjetas y la comparación. Repuestín comenta el plan que se mira y se asoma sobre el que conviene. */
function Planes({ perfil, vista, cuenta, onElegir, onCta }) {
  const { planes, lanzamiento, cargando, fallo, reintentar } = usePlanesPublicos(vista.perfil);
  const [elegido, setElegido] = useState(null);
  const [mirando, setMirando] = useState(null);
  const esTienda = perfil.clave === 'tiendas';

  const plan = (codigo) => planes.find((p) => p.codigo === codigo);
  const recomendado = planes.find((p) => vista.lemas[tipoDe(p)]?.recomendado);
  const destacado = elegido || recomendado?.codigo;
  const mirado = plan(mirando);
  const texto = mirado && mirando !== elegido
    ? comentarPlan(mirado, planes[planes.indexOf(mirado) - 1], esTienda)
    : elegido ? recomendarPlan(plan(elegido), vista.catalogo(plan(elegido).beneficios), planes.some((p) => p.disponible && p.mensualidad > plan(elegido).mensualidad)) : PREGUNTAS[perfil.clave];

  return (
    <section className="pl-planes" id="planes" aria-labelledby="pl-planes">
      <div className="pl-ancho">
        <h2 id="pl-planes">{vista.planesTitulo}</h2>
        {cargando && <p className="pl-aviso" role="status">Cargando los planes…</p>}
        {fallo && (
          <div className="pl-aviso" role="alert">
            <p>No pudimos cargar los planes. Tu conexión puede estar lenta.</p>
            <button type="button" className="pl-boton" onClick={() => reintentar()}>Intentar de nuevo</button>
            {!cuenta && <button type="button" className="pl-boton is-claro" onClick={onCta}>{perfil.cta}</button>}
          </div>
        )}
        {planes.length > 0 && (
          <>
            <PlanesAsesor planes={planes} vista={vista} texto={texto} elegido={elegido} lanzamiento={lanzamiento}
              onElegir={(codigo) => { setElegido(codigo); setMirando(null); }} />
            <div className="pl-tarjetas" onPointerLeave={() => setMirando(null)}>
              {planes.map((p, i) => (
                <PlanesTarjeta key={p.codigo} plan={p} anterior={planes[i - 1]} planes={planes} vista={vista}
                  destacada={p.codigo === destacado} elegida={p.codigo === elegido} cinta={elegido ? 'El que te calza' : 'Recomendado'}
                  propio={Boolean(cuenta)} actual={cuenta?.plan === p.codigo} onMirar={setMirando} onElegir={onElegir} />
              ))}
            </div>
            <PlanesComparar planes={planes} vista={vista} />
            <Notas esTienda={esTienda} implementacion={planes[0].implementacion} cupo={lanzamiento?.cupo} />
          </>
        )}
      </div>
    </section>
  );
}

/**
 * Página de planes de un perfil, la que abre «Planes» en el inicio y la que se enlaza desde la publicidad. Quien ya
 * tiene una cuenta de este perfil va a «Mi plan» en vez de registrarse de nuevo.
 */
export default function BeneficiosPerfil({ perfil, onCta, onElegir }) {
  const navigate = useNavigate();
  const cuentaConPlan = useCuentaConPlan();
  const cuenta = cuentaConPlan?.clave === perfil.clave ? cuentaConPlan : null;
  const vista = VISTAS_PLANES[perfil.clave];
  const esTienda = perfil.clave === 'tiendas';
  const cta = cuenta ? 'Ver mi plan' : perfil.cta;
  const alCta = cuenta ? () => navigate(cuenta.ruta) : onCta;

  return (
    <main className="pl">
      <PlanesPortada perfil={perfil} vista={vista} cta={cta} onCta={alCta} />
      <BeneficiosPestanas activa={perfil.clave} />
      <Planes perfil={perfil} vista={vista} cuenta={cuenta} onCta={alCta} onElegir={cuenta ? alCta : onElegir} />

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

      <section className="pl-incluido" aria-labelledby="pl-incluido">
        <img src={vista.piezas[0]} alt="" loading="lazy" />
        <div>
          <h2 id="pl-incluido">Incluido en los tres planes</h2>
          <ul>{vista.incluido.map((t) => <li key={t}><Check size={17} strokeWidth={3} aria-hidden="true" />{t}</li>)}</ul>
        </div>
        <img src={vista.piezas[1]} alt="" loading="lazy" />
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
