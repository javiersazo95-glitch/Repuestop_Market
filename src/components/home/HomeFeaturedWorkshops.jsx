import React from 'react';
import { ArrowRight, Wrench } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { SOLO_CON_PLAN } from '../../config/destacados';
import { getTalleresApi, getTalleresPortadaApi } from '../../services/api';
import { adaptTalleres, tallerCoverPosition } from '../../services/adapters';
import { ROUTES, tallerPath } from '../../routes/paths';
import { SERVICE_CATEGORIES } from '../../data/talleresData';
import CarruselDestacados from './CarruselDestacados';
import TarjetaDestacada from './TarjetaDestacada';
import VitrinaInicio from './VitrinaInicio';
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

/**
 * Talleres con plan Avanzado, rotulados y rotando. En el inicio (`enInicio`) van en su vitrina y, después de ellos, todos los
 * registrados. Sin ninguno, la sección no aparece.
 */
export default function HomeFeaturedWorkshops({ enInicio = false }) {
  const { data: conPlan = [] } = useQuery({
    queryKey: ['talleres-portada'],
    queryFn: ({ signal }) => getTalleresPortadaApi({ signal }),
    select: adaptTalleres,
    retry: false,
  });
  const { data: todos = [] } = useQuery({
    queryKey: ['talleres-inicio'],
    queryFn: ({ signal }) => getTalleresApi({ signal }),
    select: adaptTalleres,
    enabled: enInicio && !SOLO_CON_PLAN,
    retry: false,
  });
  const resto = todos.filter((t) => !conPlan.some((p) => p.id === t.id)).sort((a, b) => (b.rating - a.rating) || (b.reviewsCount - a.reviewsCount));
  const talleres = [...conPlan.map((t) => ({ ...t, conPlan: true })), ...resto];
  if (talleres.length === 0) return null;

  const tarjetas = talleres.map((taller) => (
    <TarjetaDestacada
      key={taller.id}
      color="#0e7a4b"
      rotulo={taller.conPlan ? 'Promocionado' : null}
      portada={taller.banner || taller.cover}
      encuadre={tallerCoverPosition(taller.banner || taller.cover)}
      foto={taller.logo}
      iniciales={taller.name.replace(/^taller\s+/i, '').slice(0, 2).toUpperCase()}
      nombre={taller.name}
      calificacion={taller.rating}
      opiniones={taller.reviewsCount}
      comuna={taller.commune}
      horario={taller.only24Hours ? 'Atiende 24 horas' : taller.hours}
      etiquetas={etiquetas(taller)}
      dato={datoUtil(taller)}
      accion={<Link className="hb-btn is-suyo" to={tallerPath({ id: taller.id, name: taller.name })} aria-label={`Ver taller ${taller.name}`}>Ver taller <ArrowRight size={16} aria-hidden="true" /></Link>}
    />
  ));
  if (enInicio) {
    return (
      <VitrinaInicio
        clase="is-talleres" id="talleres-destacados-title" icono={Wrench} titulo="Talleres" destacado="que cuidan tu auto"
        puntos={['Documentos revisados', 'Ves el precio y pides hora en línea']} boton="Ver todos los talleres" a={ROUTES.talleres}
        cupo={{ titulo: '¿Tienes un taller?', texto: 'Muéstralo en este espacio.', a: ROUTES.benefitsWorkshops }}
      >
        {tarjetas}
      </VitrinaInicio>
    );
  }
  return (
    <section className="hb-stores" aria-labelledby="talleres-destacados-title">
      <div className="hb-stores-head">
        <h2 id="talleres-destacados-title" className="hb-titulo">Talleres <em>que cuidan tu auto</em></h2>
      </div>
      <CarruselDestacados>{tarjetas}</CarruselDestacados>
    </section>
  );
}
