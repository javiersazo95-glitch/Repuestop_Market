import React from 'react';
import { Star } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import MarketplaceProductCard from './MarketplaceProductCard';
import { getDestacadosTiendaApi } from '../services/api';
import { adaptProduct } from '../services/adapters';

/** Los repuestos que la tienda eligio mostrar primero. Sin destacados no ocupa espacio. */
export default function TiendaDestacados({ storeId, onView }) {
  const { data } = useQuery({
    queryKey: ['tienda-destacados', storeId],
    queryFn: () => getDestacadosTiendaApi(storeId),
    enabled: Boolean(storeId),
    staleTime: 60 * 1000,
  });
  const productos = (data || []).map(adaptProduct).filter(Boolean);
  if (productos.length === 0) return null;

  return (
    <section className="container tienda-destacados" aria-label="Repuestos destacados de la tienda">
      <h2><Star size={20} aria-hidden="true" /> Destacados</h2>
      <div className="tienda-destacados-lista">
        {productos.map((producto) => (
          <MarketplaceProductCard key={producto.id} product={producto} onView={onView} />
        ))}
      </div>
    </section>
  );
}
