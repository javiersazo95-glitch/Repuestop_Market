import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { qk } from '../../services/queryKeys';
import { getPortadaStoresApi, getPublicStoresApi } from '../../services/api';
import { adaptPage, adaptStore } from '../../services/adapters';
import { storePath } from '../../routes/paths';
import { isModifiedClick } from '../../utils/linkClick';
import CarruselDestacados from './CarruselDestacados';
import TarjetaDestacada from './TarjetaDestacada';

const nf = new Intl.NumberFormat('es-CL');
const MAXIMO = 8;

/**
 * Inicio · "Compra en tiendas destacadas": primero las que lo tienen en su plan (rotan y van rotuladas) y los lugares
 * que sobren, las casas de repuestos mejor evaluadas.
 */
export default function HomeFeaturedStores({ onOpenStores, onSelectStore }) {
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
  const shown = [...pagadas, ...resto].slice(0, Math.max(MAXIMO, pagadas.length));

  return (
    <section className="hb-stores container" aria-labelledby="home-stores-title">
      <div className="hb-stores-head">
        <div>
          <h2 id="home-stores-title">Compra en tiendas destacadas</h2>
          <p>Casas de repuestos verificadas.</p>
        </div>
        {onOpenStores && (
          <button type="button" className="hb-btn hb-btn-outline" onClick={onOpenStores}>
            Ver todas las tiendas <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <CarruselDestacados>
        {shown.map((store) => (
          <TarjetaDestacada
            key={store.id}
            rotulo={store.destacada ? 'Destacada' : null}
            foto={store.logoUrl || store.userProfileUrl || store.imagenUrl}
            iniciales={store.initials}
            fondo={`linear-gradient(145deg, ${store.bgColor || '#1268f3'}, #071934)`}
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
                className="hb-btn hb-btn-outline hb-btn-sm"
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
      </CarruselDestacados>
    </section>
  );
}
