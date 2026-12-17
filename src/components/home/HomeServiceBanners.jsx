import React from 'react';
import { ArrowRight, Check, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import EngineIcon from '../EngineIcon';
import { ROUTES } from '../../routes/paths';
import Feature from '../../remoteConfig/Feature';

function Banner({ id, clase, icono, titulo, destacado, puntos, boton, alTocar }) {
  return (
    <section className={`hb-banner ${clase}`} aria-labelledby={id}>
      <div className="hb-banner-copy">
        <span className="hb-banner-icon">{icono}</span>
        <h2 id={id}>{titulo} <em>{destacado}</em></h2>
        <ul>{puntos.map((p) => <li key={p}><Check size={17} strokeWidth={3} aria-hidden="true" /> {p}</li>)}</ul>
        <button type="button" className="hb-btn is-sol" onClick={alTocar}>{boton} <ArrowRight size={19} aria-hidden="true" /></button>
      </div>
    </section>
  );
}

/** Inicio · dos banners lado a lado: Fallas automotrices y Talleres mecánicos. */
export default function HomeServiceBanners({ showWorkshops = true }) {
  const navigate = useNavigate();
  return (
    <div className={`hb-duo ${showWorkshops ? '' : 'is-single'}`}>
      <Feature flag="market.home.fallas">
        <Banner id="home-fallas-title" clase="is-fallas" icono={<EngineIcon size={30} />} titulo="¿Tu auto falla?" destacado="Cuéntanos qué hace"
          puntos={['Los talleres te orientan sin costo', 'Conoces el rango de precio antes de ir']} boton="Contar mi falla" alTocar={() => navigate(ROUTES.faults)} />
      </Feature>
      {showWorkshops && (
        <Feature flag="market.home.talleres">
          <Banner id="home-talleres-title" clase="is-talleres" icono={<Wrench size={28} aria-hidden="true" />} titulo="Talleres de confianza" destacado="cerca de ti"
            puntos={['Talleres con documentos revisados', 'Pides hora en línea']} boton="Ver talleres" alTocar={() => navigate(ROUTES.talleres)} />
        </Feature>
      )}
    </div>
  );
}
