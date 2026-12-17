import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getTalleresPortadaApi } from '../../services/api';
import { adaptTalleres } from '../../services/adapters';
import { tallerPath } from '../../routes/paths';
import { SERVICE_CATEGORIES } from '../../data/talleresData';
import CarruselDestacados from './CarruselDestacados';
import TarjetaDestacada from './TarjetaDestacada';
import '../../styles/home-sections.css';

const pesos = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 });

/** Lo más útil que se puede decir del taller en una línea. */
function datoUtil(taller) {
  if (taller.hasOnlineBooking) return 'Agenda en línea';
  if (taller.homeService) return 'Va a domicilio';
  if (taller.priceFrom > 0) return `Desde ${pesos.format(taller.priceFrom)}`;
  const total = taller.services.length;
  return total > 0 ? `${total} ${total === 1 ? 'servicio' : 'servicios'}` : null;
}

function etiquetas(taller) {
  const categoria = SERVICE_CATEGORIES.find((item) => item.id === taller.categories[0])?.label;
  return [...new Set([categoria, taller.specialistBrands[0]].filter(Boolean))];
}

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
    <section className="hb-stores" aria-labelledby="talleres-destacados-title">
      <div className="hb-stores-head">
        <h2 id="talleres-destacados-title" className="hb-titulo">Talleres <em>destacados</em></h2>
      </div>
      <CarruselDestacados>
        {talleres.map((taller) => (
          <TarjetaDestacada
            key={taller.id}
            color="#0e7a4b"
            rotulo="Destacado"
            foto={taller.logo}
            iniciales={taller.name.slice(0, 2).toUpperCase()}
            nombre={taller.name}
            calificacion={taller.rating}
            opiniones={taller.reviewsCount}
            comuna={taller.commune}
            horario={taller.only24Hours ? 'Atiende 24 horas' : taller.hours}
            etiquetas={etiquetas(taller)}
            dato={datoUtil(taller)}
            accion={<Link className="hb-btn is-azul" to={tallerPath({ id: taller.id, name: taller.name })}>Ver taller</Link>}
          />
        ))}
      </CarruselDestacados>
    </section>
  );
}
