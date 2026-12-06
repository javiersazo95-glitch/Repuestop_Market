import React, { useState } from 'react';
import { useParametro } from '../../remoteConfig/hooks';
import { usePlanComercial } from '../../hooks/usePlanComercial';
import { calculateSimplePricingSummary, flowRateLabel, standardRateLabel } from '../../utils/pricing';
import { montoCLP } from '../../utils/activacionTienda';
import '../../styles/beneficios.css';

/** Rango de la calculadora: de un repuesto chico a uno de alto valor. */
const PRECIO_MIN = 5000;
const PRECIO_MAX = 500000;
const PRECIO_PASO = 5000;
const PRECIO_INICIAL = 100000;

const textoMeses = (n) => (Number(n) === 1 ? '1 mes' : `${n} meses`);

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

/** Panel oscuro de las tiendas: lo que cuesta, a la izquierda, y la calculadora, a la derecha. */
function PanelTiendas() {
  const plan = usePlanComercial();
  return (
    <section className="bn-panel" id="calculadora" aria-labelledby="bn-costo">
      <div className="bn-panel-texto">
        <h2 id="bn-costo">{plan ? 'Un plan simple, y la tarifa solo cuando vendes' : 'Publicar es gratis. Pagas solo cuando vendes.'}</h2>
        {plan ? (
          <ul className="bn-costos">
            <li><strong>{montoCLP(plan.implementacion)}</strong> de implementación, una sola vez.</li>
            <li><strong>{montoCLP(plan.mensualidad)}</strong> al mes. Las primeras {plan.cupoMesesGratis} tiendas no la pagan durante {textoMeses(plan.mesesGratis)}.</li>
            <li>Más la tarifa de servicio de cada venta. Todos los montos del plan incluyen IVA.</li>
          </ul>
        ) : (
          <p>Subir tu catálogo no cuesta. Cuando vendes, la tarifa de servicio se descuenta de esa misma venta.</p>
        )}
      </div>
      <Calculadora />
    </section>
  );
}

/** Panel oscuro de los talleres: solo existe con el plan de talleres vigente, porque sin él no hay precio que mostrar. */
function PanelTalleres() {
  const activo = useParametro('taller.plan.activo', false);
  const inscripcion = Number(useParametro('taller.plan.inscripcion', 0)) || 0;
  const mensualidad = Number(useParametro('taller.plan.mensualidad', 0)) || 0;
  const meses = Number(useParametro('taller.plan.meses-gratis', 0)) || 0;
  const cupo = Number(useParametro('taller.plan.cupo', 0)) || 0;
  if (activo !== true || mensualidad <= 0) return null;
  return (
    <section className="bn-panel bn-panel-simple" aria-labelledby="bn-costo">
      <div className="bn-panel-texto">
        <h2 id="bn-costo">Una mensualidad, sin comisión por tus trabajos</h2>
        <ul className="bn-costos">
          <li>{inscripcion > 0 ? <><strong>{montoCLP(inscripcion)}</strong> de inscripción.</> : <>Inscribirte <strong>no tiene costo</strong>.</>}</li>
          {meses > 0 && cupo > 0 && <li>Los primeros {cupo} talleres no pagan mensualidad durante {textoMeses(meses)}.</li>}
          <li>El servicio lo cobras tú, directo al cliente.</li>
        </ul>
      </div>
      <p className="bn-precio-taller">
        <strong>{montoCLP(mensualidad)}</strong>
        <span>al mes, IVA incluido</span>
      </p>
    </section>
  );
}

/**
 * Página de beneficios de un perfil, para enlazar desde la publicidad. Una portada con imagen real, la
 * secuencia de pasos, los beneficios como lista, un panel con el costo, para quién es y para quién no, y
 * las preguntas. Solo dice lo que la plataforma ya hace.
 */
export default function BeneficiosPerfil({ perfil, onCta }) {
  const esTienda = perfil.clave === 'tiendas';
  return (
    <main className={`bn-pagina bn-${perfil.clave}`}>
      <header className="bn-hero">
        <div className="bn-hero-texto">
          <h1>{perfil.titulo}</h1>
          <p className="bn-subtitulo">{perfil.subtitulo}</p>
          <div className="bn-acciones">
            <button type="button" className="bn-boton" onClick={onCta}>{perfil.cta}</button>
            <a className="bn-enlace" href={esTienda ? '#calculadora' : '#pasos'}>{perfil.secundario}</a>
          </div>
        </div>
        <figure className="bn-hero-imagen">
          <img src={perfil.imagen} alt={perfil.imagenAlt} width={perfil.imagenAncho} height={perfil.imagenAlto} />
        </figure>
      </header>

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

      <section className="bn-seccion" aria-labelledby="bn-beneficios">
        <h2 id="bn-beneficios">Lo que ganas</h2>
        <dl className="bn-filas">
          {perfil.beneficios.map(({ titulo, texto }) => (
            <div key={titulo} className="bn-fila"><dt>{titulo}</dt><dd>{texto}</dd></div>
          ))}
        </dl>
      </section>

      {esTienda ? <PanelTiendas /> : <PanelTalleres />}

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
    </main>
  );
}
