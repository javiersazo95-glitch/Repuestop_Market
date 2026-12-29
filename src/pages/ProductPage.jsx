import React from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react';
import ProductDetailPage from '../components/ProductDetailPage';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import { useAppNavigation } from '../routes/useAppNavigation';
import { ROUTES, parseIdSlug } from '../routes/paths';
import { useDocumentTitle, useNoIndexWhen } from '../routes/useDocumentTitle';
import { productSeo, productTitle, usePageSeo } from '../routes/pageSeo';
import { getPublicProductApi } from '../services/api';
import { adaptProduct } from '../services/adapters';
import { qk } from '../services/queryKeys';
import { esNoPublicado } from '../utils/publicacion';

import ProductDetailSkeleton from '../components/skeletons/ProductDetailSkeleton';

// Sin respaldo por el listado: solo cubria los 100 repuestos mas nuevos y daba por retirado
// cualquiera mas antiguo en cuanto la ficha fallaba por un instante.
async function fetchProductById(productId, signal) {
  return adaptProduct(await getPublicProductApi(productId, { signal }));
}

export default function ProductPage() {
  const { productId: productParam } = useParams();
  const location = useLocation();
  const nav = useAppNavigation();
  const { user } = useAuth();
  const { activeVehicle, addToCart, openQuote } = useMarketplace();

  const productId = parseIdSlug(productParam);
  // Al llegar navegando desde el catálogo el producto ya viaja en el state; la
  // petición solo ocurre cuando se entra por URL directa o tras un refresco.
  const preloaded = location.state?.product;
  const initialData = preloaded && String(preloaded.id) === String(productId) ? preloaded : undefined;

  const { data: product, isLoading, error, refetch } = useQuery({
    queryKey: qk.product(productId),
    queryFn: ({ signal }) => fetchProductById(productId, signal),
    initialData,
    initialDataUpdatedAt: 0,
    enabled: Boolean(productId),
    staleTime: 10 * 1000,
  });

  const noPublicado = esNoPublicado(error);
  // Con un fallo pasajero y el repuesto ya en pantalla (venia del catalogo), se sigue mostrando.
  const noCargo = Boolean(error) && !noPublicado && !product;

  useDocumentTitle(productTitle(product) || 'Repuesto');
  // Despues del titulo: og:title toma el document.title que acaba de fijarse.
  usePageSeo(noPublicado ? null : productSeo(product));
  useNoIndexWhen(noPublicado);

  if (noPublicado || noCargo) {
    return (
      <div className="route-status-panel">
        <AlertCircle size={38} aria-hidden="true" />
        <h2>{noPublicado ? 'No encontramos este repuesto' : 'No pudimos cargar este repuesto'}</h2>
        <p>{noPublicado ? 'Este repuesto ya no está publicado.' : error.message}</p>
        {noCargo && (
          <button type="button" className="route-status-action" onClick={() => refetch()}>
            <RefreshCw size={16} /> Reintentar
          </button>
        )}
        <button
          type="button"
          className={noCargo ? 'route-status-action secondary' : 'route-status-action'}
          onClick={() => nav.goBack(ROUTES.catalog)}
        >
          <ArrowLeft size={16} /> {nav.canGoBack ? 'Volver' : 'Volver al catálogo'}
        </button>
      </div>
    );
  }

  if (isLoading || !product) {
    return <ProductDetailSkeleton />;
  }

  return (
    <ProductDetailPage
      product={product}
      user={user}
      activeVehicle={activeVehicle}
      // Vuelve a donde se abrio la ficha (catalogo con sus filtros, inicio, tienda, favoritos o
      // el repuesto anterior); solo con entrada directa cae al catalogo.
      onBack={() => nav.goBack(ROUTES.catalog)}
      backLabel={nav.canGoBack ? 'Volver' : 'Volver al catálogo'}
      onAddToCart={addToCart}
      onOpenQuote={openQuote}
      onSelectProduct={nav.goProduct}
      onOpenStore={product.proveedorId
        ? () => nav.goStore({ id: product.proveedorId, nombre: product.vendedor })
        : null}
    />
  );
}
