import React from 'react';
import { useQuery } from '@tanstack/react-query';
import MarketplaceProductCard from './MarketplaceProductCard';
import { getStoreProductsApi } from '../services/api';
import { adaptProduct } from '../services/adapters';
import '../styles/tienda-vistas.css';

const FILAS = 3;
const POR_FILA = 5;
/** Una categoria con menos repuestos no da para una fila. */
const MINIMO_POR_FILA = 4;

function Fila({ storeId, categoria, onView, onVerMas }) {
  const { data } = useQuery({
    queryKey: ['tienda-fila', storeId, categoria.id],
    queryFn: ({ signal }) => getStoreProductsApi(storeId, {
      categoriaId: categoria.id, size: POR_FILA, sort: 'stock,desc', signal,
    }),
    staleTime: 60 * 1000,
  });
  const productos = (data?.content || []).map(adaptProduct).filter(Boolean);
  if (productos.length === 0) return null;

  return (
    <section className="container tv-fila" aria-label={categoria.nombre}>
      <header>
        <h2>{categoria.nombre}</h2>
        <button type="button" onClick={() => onVerMas(categoria)}>Ver más ({categoria.productos})</button>
      </header>
      <div className="tv-fila-lista">
        {productos.map((producto) => <MarketplaceProductCard key={producto.id} product={producto} onView={onView} />)}
      </div>
    </section>
  );
}

/** La vitrina de «Inicio»: las categorias con mas repuestos. Se arma sola con lo publicado. */
export default function TiendaFilas({ storeId, categorias, onView, onVerMas }) {
  return categorias
    .filter((categoria) => categoria.productos >= MINIMO_POR_FILA)
    .slice(0, FILAS)
    .map((categoria) => (
      <Fila key={categoria.id} storeId={storeId} categoria={categoria} onView={onView} onVerMas={onVerMas} />
    ));
}
