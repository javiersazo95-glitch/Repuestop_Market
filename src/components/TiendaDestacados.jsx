import React from 'react';
import { Star } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import MarketplaceProductCard from './MarketplaceProductCard';
import { getDestacadosTiendaApi, getStoreProductsApi } from '../services/api';
import { adaptProduct } from '../services/adapters';

/** Cuantos repuestos se muestran cuando la tienda no eligio destacados. */
const DE_RESPALDO = 6;

/**
 * Los repuestos que la tienda eligio mostrar primero. Si no eligio ninguno y `conRespaldo` esta activo, muestra
 * algunos de los publicados, para que «Resumen» siempre tenga productos arriba. Sin nada, no ocupa espacio.
 */
export default function TiendaDestacados({ storeId, onView, conRespaldo = false, onVerTodos }) {
  const destacados = useQuery({
    queryKey: ['tienda-destacados', storeId],
    queryFn: () => getDestacadosTiendaApi(storeId),
    enabled: Boolean(storeId),
    staleTime: 60 * 1000,
  });
  const elegidos = (destacados.data || []).map(adaptProduct).filter(Boolean);
  const sinElegidos = !destacados.isLoading && elegidos.length === 0;
  const respaldo = useQuery({
    queryKey: ['tienda-respaldo', storeId],
    queryFn: ({ signal }) => getStoreProductsApi(storeId, { size: DE_RESPALDO, sort: 'stock,desc', signal }),
    enabled: Boolean(storeId) && conRespaldo && sinElegidos,
    staleTime: 60 * 1000,
  });
  const productos = elegidos.length ? elegidos : (respaldo.data?.content || []).map(adaptProduct).filter(Boolean);
  if (productos.length === 0) return null;
  const titulo = elegidos.length ? 'Repuestos destacados' : 'Repuestos de la tienda';

  return (
    <section className="tienda-destacados" aria-label={titulo}>
      <header>
        <h2><Star size={20} aria-hidden="true" /> {titulo}</h2>
        {onVerTodos && <button type="button" className="tn-enlace" onClick={onVerTodos}>Ver todos</button>}
      </header>
      <div className="tienda-destacados-lista">
        {productos.map((producto) => (
          <MarketplaceProductCard key={producto.id} product={producto} onView={onView} />
        ))}
      </div>
    </section>
  );
}
