import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Plus } from 'lucide-react';
import CarruselDestacados from './CarruselDestacados';

/**
 * Una vitrina del inicio: qué es y por qué confiar, y al lado las tarjetas. `clase` le da su color y su forma: `is-tiendas`
 * (título arriba), `is-talleres` (panel a la izquierda) o `is-automotoras` (panel a la derecha). Sin tarjetas queda solo el panel.
 */
export default function VitrinaInicio({ clase, id, icono: Icono, titulo, destacado, puntos, boton, a, cupo, children }) {
  const tarjetas = React.Children.toArray(children);
  return (
    <section className={`hb-vitrina ${clase} ${tarjetas.length ? '' : 'es-sola'}`} aria-labelledby={id}>
      <div className="hb-vitrina-panel">
        <span className="hb-vitrina-icono"><Icono size={30} aria-hidden="true" /></span>
        <h2 id={id}>{titulo} <em>{destacado}</em></h2>
        <ul>{puntos.map((p) => <li key={p}><Check size={17} strokeWidth={3} aria-hidden="true" /> {p}</li>)}</ul>
        <Link className="hb-btn is-sol" to={a}>{boton} <ArrowRight size={19} aria-hidden="true" /></Link>
      </div>
      {tarjetas.length > 0 && (
        <CarruselDestacados>
          {tarjetas}
          <Link key="cupo" className="hb-cupo" to={cupo.a}>
            <i><Plus size={30} aria-hidden="true" /></i><b>{cupo.titulo}</b><span>{cupo.texto}</span><em>Ver cómo <ArrowRight size={17} aria-hidden="true" /></em>
          </Link>
        </CarruselDestacados>
      )}
    </section>
  );
}
