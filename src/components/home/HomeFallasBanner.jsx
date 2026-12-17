import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import EngineIcon from '../EngineIcon';
import { ROUTES } from '../../routes/paths';

const PUNTOS = ['Los talleres te orientan sin costo', 'Conoces el rango de precio antes de ir'];

/** Inicio · Fallas automotrices: la persona cuenta qué le pasa a su auto y los talleres le responden. */
export default function HomeFallasBanner() {
  return (
    <section className="hb-banner is-fallas" aria-labelledby="home-fallas-title">
      <div className="hb-banner-copy">
        <span className="hb-banner-icon"><EngineIcon size={30} /></span>
        <h2 id="home-fallas-title">¿Tu auto falla? <em>Cuéntanos qué hace</em></h2>
        <ul>{PUNTOS.map((p) => <li key={p}><Check size={17} strokeWidth={3} aria-hidden="true" /> {p}</li>)}</ul>
        <Link className="hb-btn is-sol" to={ROUTES.faults}>Contar mi falla <ArrowRight size={19} aria-hidden="true" /></Link>
      </div>
    </section>
  );
}
