import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SOLO_CON_PLAN } from '../../config/destacados';
import { personPath, ROUTES } from '../../routes/paths';
import { getAutomotorasPortadaApi, resolveMediaUrl } from '../../services/api';
import TarjetaDestacada from './TarjetaDestacada';
import VitrinaInicio from './VitrinaInicio';

/** Inicio · Automotoras: todas las aprobadas, primero las promocionadas y las de mejor plan (lo ordena el servidor). Sin ninguna queda el panel. */
export default function HomeFeaturedDealers() {
  const { data: automotoras = [] } = useQuery({
    queryKey: ['automotoras-portada'],
    queryFn: ({ signal }) => getAutomotorasPortadaApi({ signal }),
    select: (data) => (Array.isArray(data) ? data : []),
    enabled: !SOLO_CON_PLAN,
    retry: false,
  });

  return (
    <VitrinaInicio
      clase="is-automotoras" id="home-automotoras-title" icono={Building2} titulo="Automotoras" destacado="con autos listos para ti"
      puntos={['Empresas con documentos revisados', 'Miras el informe del auto antes de ir']} boton="Ver autos en venta" a={ROUTES.vehicles}
      cupo={{ titulo: '¿Tienes una automotora?', texto: 'Muestra tus autos en este espacio.', a: ROUTES.benefitsDealers }}
    >
      {automotoras.map((x) => (
        <TarjetaDestacada
          key={x.usuarioId} rotulo={x.promocionada ? 'Promocionada' : null} portada="/automotora/portada-panel.webp" foto={resolveMediaUrl(x.logoUrl)} iniciales={x.nombreFantasia.replace(/^automotora\s+/i, '').slice(0, 2).toUpperCase()} color="#a3243c"
          nombre={x.nombreFantasia} verificada comuna={[x.comuna, x.region].filter(Boolean).join(', ')}
          cifra={x.avisosActivos > 0 ? [x.avisosActivos, x.avisosActivos === 1 ? 'auto en venta' : 'autos en venta'] : null} dato={x.avisosActivos > 0 ? null : 'Pronto publica sus autos'}
          accion={<Link className="hb-btn is-suyo" to={personPath(x.usuarioId)} aria-label={`Ver los autos de ${x.nombreFantasia}`}>Ver sus autos <ArrowRight size={16} aria-hidden="true" /></Link>}
        />
      ))}
    </VitrinaInicio>
  );
}
