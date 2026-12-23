import React from 'react';
import { ArrowRight, Store } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { SOLO_CON_PLAN } from '../../config/destacados';
import { qk } from '../../services/queryKeys';
import { getPortadaStoresApi, getPublicStoresApi } from '../../services/api';
import { adaptPage, adaptStore } from '../../services/adapters';
import { ROUTES, storePath } from '../../routes/paths';
import { isModifiedClick } from '../../utils/linkClick';
import TarjetaDestacada from './TarjetaDestacada';
import VitrinaInicio from './VitrinaInicio';

const nf = new Intl.NumberFormat('es-CL');
const MAXIMO = 40;

/**
 * Inicio · Casas de repuestos: primero las que lo tienen en su plan (rotan y van rotuladas) y después
 * todas las registradas, de la mejor evaluada hacia abajo.
 */
export default function HomeFeaturedStores({ onSelectStore }) {
  const { data: stores = [] } = useQuery({
    queryKey: qk.stores({ size: MAXIMO }),
    queryFn: ({ signal }) => getPublicStoresApi({ page: 0, size: MAXIMO, signal }),
    select: (data) => adaptPage(data, adaptStore).items,
  });
  const { data: pagadas = [] } = useQuery({
    queryKey: ['tiendas-portada'],
    queryFn: ({ signal }) => getPortadaStoresApi({ signal }),
    select: (data) => (Array.isArray(data) ? data : []).map((s) => ({ ...adaptStore(s), destacada: true })),
    retry: false,
  });
  const resto = stores
    .filter((s) => !pagadas.some((p) => String(p.id) === String(s.id)))
    .sort((a, b) => (b.rating - a.rating) || (b.reviewCount - a.reviewCount));
  const shown = SOLO_CON_PLAN ? pagadas : [...pagadas, ...resto];

  if (!shown.length) return null;

  return (
    <VitrinaInicio
      clase="is-tiendas" id="home-stores-title" icono={Store} titulo="Casas de repuestos" destacado="en las que puedes confiar"
      puntos={['Documentos revisados antes de publicar', 'Pagas protegido hasta recibir']} boton="Ver todas las tiendas" a={ROUTES.stores}
      cupo={{ titulo: '¿Tienes una tienda?', texto: 'Muéstrala en este espacio.', a: ROUTES.benefitsStores }}
    >
        {shown.map((store) => (
          <TarjetaDestacada
            key={store.id}
            rotulo={store.destacada ? 'Promocionada' : null}
            portada={store.coverUrl}
            foto={store.logoUrl || store.userProfileUrl || store.imagenUrl}
            color={store.bgColor}
            iniciales={store.initials}
            nombre={store.nombre}
            verificada={store.verificada}
            calificacion={store.rating}
            opiniones={store.reviewCount}
            comuna={store.comuna}
            horario={store.horario}
            etiquetas={store.marcasEspecialistas.slice(0, 2).map((marca) => marca.nombre)}
            dato={store.totalPublicaciones > 0
              ? `${nf.format(store.totalPublicaciones)} ${store.totalPublicaciones === 1 ? 'producto' : 'productos'}`
              : store.metodosEnvio.join(' · ')}
            accion={(
              /* 16-nov: <a href> real para que Google llegue a la ficha de la tienda desde el inicio. */
              <a
                className="hb-btn is-suyo"
                href={storePath(store)}
                aria-label={`Ver tienda ${store.nombre}`}
                onClick={(event) => {
                  if (isModifiedClick(event)) return;
                  event.preventDefault();
                  onSelectStore(store);
                }}
              >
                Ver tienda <ArrowRight size={14} aria-hidden="true" />
              </a>
            )}
          />
        ))}
    </VitrinaInicio>
  );
}
