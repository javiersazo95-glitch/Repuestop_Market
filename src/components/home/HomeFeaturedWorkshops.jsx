import React from 'react';
import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getTalleresPortadaApi } from '../../services/api';
import { adaptTalleres } from '../../services/adapters';
import { tallerPath } from '../../routes/paths';
import '../../styles/home-sections.css';

/** Talleres con plan Avanzado, rotulados y rotando. Sin ninguno, la sección no aparece. */
export default function HomeFeaturedWorkshops() {
  const { data: talleres = [] } = useQuery({
    queryKey: ['talleres-portada'],
    queryFn: ({ signal }) => getTalleresPortadaApi({ signal }),
    select: adaptTalleres,
    retry: false,
  });
  if (talleres.length === 0) return null;

  return (
    <section className="hb-stores container" aria-labelledby="talleres-destacados-title">
      <div className="hb-stores-head">
        <h2 id="talleres-destacados-title">Talleres destacados</h2>
      </div>
      <div className="hb-stores-grid">
        {talleres.map((taller) => (
          <article key={taller.id} className="hb-store-card">
            <span className="hb-store-avatar">
              {taller.logo ? <img src={taller.logo} alt="" loading="lazy" /> : <b>{taller.name.slice(0, 2).toUpperCase()}</b>}
            </span>
            <span className="hb-store-info">
              <span className="hb-store-tag">Destacado</span>
              <strong>{taller.name}</strong>
              {taller.reviewsCount > 0
                ? <span className="hb-store-rating"><Star size={13} fill="currentColor" aria-hidden="true" /> {taller.rating.toFixed(1)} <em>({taller.reviewsCount})</em></span>
                : <span className="hb-store-rating is-new">{taller.commune}</span>}
              <Link className="hb-btn hb-btn-outline hb-btn-sm" to={tallerPath({ id: taller.id, name: taller.name })}>Ver taller</Link>
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
