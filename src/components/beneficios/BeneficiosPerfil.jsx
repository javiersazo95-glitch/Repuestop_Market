import React, { useState } from 'react';
import { calculateSimplePricingSummary, flowRateLabel, standardRateLabel } from '../../utils/pricing';
import { montoCLP } from '../../utils/activacionTienda';
import BeneficiosPestanas from './BeneficiosPestanas';
import PlanesPerfil from './PlanesPerfil';
import '../../styles/beneficios.css';
import '../../styles/beneficios-planes.css';

/** Rango de la calculadora: de un repuesto chico a uno de alto valor. */
const PRECIO_MIN = 5000;
const PRECIO_MAX = 500000;
const PRECIO_PASO = 5000;
const PRECIO_INICIAL = 100000;

/**
 * Lo que queda de una venta después de las tarifas, con las tasas vigentes. Es lo único interactivo de la
 * página: el vendedor mueve el precio y ve su número, que es la pregunta que se hace antes de registrarse.
 */
function Calculadora() {
  const [precio, setPrecio] = useState(PRECIO_INICIAL);
  const r = calculateSimplePricingSummary(precio);
  return (
    <div className="bn-calc">
      <label htmlFor="bn-precio" className="bn-calc-precio">
        <span>Precio del repuesto</span>
        <strong>{montoCLP(precio)}</strong>
      </label>
      <input
        id="bn-precio"
        type="range"
        min={PRECIO_MIN}
        max={PRECIO_MAX}
        step={PRECIO_PASO}
        value={precio}
        onChange={(e) => setPrecio(Number(e.target.value))}
      />
      <p className="bn-recibes" aria-live="polite">
        <span>Recibes</span>
        <strong>{montoCLP(r.netEarnings)}</strong>
      </p>
      <dl className="bn-calc-detalle">
        <div><dt>Tarifa de servicio, {standardRateLabel()} + IVA</dt><dd>− {montoCLP(r.breakdown.repuestopWithIva)}</dd></div>
        <div><dt>Procesamiento de pago Flow, {flowRateLabel()} + IVA</dt><dd>− {montoCLP(r.breakdown.flowWithIva)}</dd></div>
      </dl>
    </div>
  );
}

/** Panel oscuro de las tiendas: cuánto queda de cada venta, con la calculadora. */
function PanelTiendas() {
  return (
    <section className="bn-panel" id="calculadora" aria-labelledby="bn-costo">
      <div className="bn-panel-texto">
        <h2 id="bn-costo">Cuánto recibes por cada venta</h2>
        <p>La tarifa de servicio se descuenta de esa misma venta, sea cual sea tu plan.</p>
      </div>
      <Calculadora />
    </section>
  );
}

/**
 * Página de beneficios de un perfil, para enlazar desde la publicidad. Arriba, las pestañas por tipo de negocio
 * y los planes de ese perfil. Debajo: los pasos (las tiendas suman la calculadora), para quién es y las preguntas.
 */
export default function BeneficiosPerfil({ perfil, onCta, onElegir }) {
  const esTienda = perfil.clave === 'tiendas';
  return (
    <main>
      <div className="bp">
        <BeneficiosPestanas activa={perfil.clave} />
        <PlanesPerfil
          perfil={perfil}
          comision={standardRateLabel()}
          onCta={onCta}
          onElegir={onElegir}
        />
      </div>
      <div className="bn-pagina">
      <section className="bn-seccion" id="pasos" aria-labelledby="bn-pasos">
        <h2 id="bn-pasos">{perfil.pasosTitulo}</h2>
        <ol className="bn-pasos">
          {perfil.pasos.map((paso, i) => (
            <li key={paso.titulo}>
              <span className="bn-numero" aria-hidden="true">{i + 1}</span>
              <h3>{paso.titulo}</h3>
              <p>{paso.texto}</p>
            </li>
          ))}
        </ol>
      </section>

      {esTienda && <PanelTiendas />}

      <section className="bn-seccion bn-doble" aria-labelledby="bn-para">
        <h2 id="bn-para">¿Es para ti?</h2>
        <div className="bn-si">
          <h3>Sí, si</h3>
          <ul>{perfil.paraQuien.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
        <div className="bn-no">
          <h3>Todavía no, si</h3>
          <ul>{perfil.noConviene.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      </section>

      <section className="bn-seccion" aria-labelledby="bn-preguntas">
        <h2 id="bn-preguntas">Preguntas frecuentes</h2>
        <div className="bn-faq">
          {perfil.preguntas.map(([q, a]) => (
            <details key={q}><summary>{q}</summary><p>{a}</p></details>
          ))}
        </div>
      </section>

      <footer className="bn-cierre">
        <h2>{perfil.cierre}</h2>
        <button type="button" className="bn-boton" onClick={onCta}>{perfil.cta}</button>
      </footer>
      </div>
    </main>
  );
}
