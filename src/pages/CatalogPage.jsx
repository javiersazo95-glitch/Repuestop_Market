import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import PartsCatalogView from '../components/PartsCatalogView';
import PedidoTallerBar from '../components/PedidoTallerBar';
import NotFoundPage from './NotFoundPage';
import { useAutosDelComprador } from '../hooks/useAutosDelComprador';
import { vehiculoActivo } from '../utils/garage/acciones';
import { useMarketplace } from '../context/MarketplaceContext';
import { catalogPageUrl, parseCatalogPagePath } from '../data/catalogPages';
import { useCategories } from '../data/categories';
import { useAppNavigation } from '../routes/useAppNavigation';
import { useCatalogUrlState } from '../routes/useCatalogUrlState';
import { ROUTES, catalogPath } from '../routes/paths';
import { useDocumentTitle, useNoIndexWhen } from '../routes/useDocumentTitle';
import { catalogPageSeo, usePageSeo } from '../routes/pageSeo';

/**
 * El catálogo: `/repuestos` con sus filtros y las direcciones fijas por categoría y pieza
 * (`/repuestos/categoria/frenos`, ver `src/data/catalogPages.js`), que son las que lee Google.
 */
export default function CatalogPage() {
  const { pathname } = useLocation();
  const { HEADER_CATEGORIES } = useCategories();
  const fija = parseCatalogPagePath(pathname);
  if (fija && !fija.page) {
    // Una categoría que existe pero aún no tiene página (pocos repuestos) abre con su filtro.
    return HEADER_CATEGORIES.some((category) => category.id === fija.categoria)
      ? <Navigate to={catalogPath({ category: fija.categoria })} replace />
      : <NotFoundPage />;
  }
  // `/perfil/repuestos` también monta esta vista: ahí no van los enlaces que sacan del panel.
  const esPublico = Boolean(fija) || pathname.replace(/\/+$/, '') === ROUTES.catalog;
  return <Catalogo page={fija?.page || null} numero={fija?.numero || 1} esPublico={esPublico} />;
}

function Catalogo({ page, numero, esPublico }) {
  const nav = useAppNavigation();
  const { activeVehicle, setActiveVehicle, openQuote, searchQuery, setSearchQuery } = useMarketplace();

  const { filter, query, page: resultsPage, showAll, advanced, syncUrl } = useCatalogUrlState();

  // Sin un vehículo elegido viene puesto el auto en uso del Garage, una vez; se puede quitar o cambiar (como en la app).
  const { enUso } = useAutosDelComprador(!activeVehicle);
  const autoPuesto = useRef(false);
  useEffect(() => {
    if (autoPuesto.current || activeVehicle || !enUso) return;
    autoPuesto.current = true;
    setActiveVehicle(vehiculoActivo(enUso));
  }, [enUso, activeVehicle, setActiveVehicle]);

  const tituloFiltro = query
    ? `Búsqueda: ${query}`
    : (filter?.subcategory || filter?.category || 'Catálogo de repuestos');
  useDocumentTitle(page ? `${page.title}${numero > 1 ? `, página ${numero}` : ''}` : tituloFiltro);
  // Despues del titulo: og:title toma el document.title que acaba de fijarse.
  usePageSeo(page ? catalogPageSeo(page, numero) : null);
  // Una pagina que se quedo sin repuestos no se guarda en Google. Solo cuando el servidor respondio
  // que hay cero: un corte de red o un error pasajero no cuenta.
  const [vaciaEn, setVaciaEn] = useState(null);
  const pagePath = page?.path || null;
  const onResultsChange = useCallback(({ total, vehicleActive, confirmed }) => {
    setVaciaEn(confirmed && total === 0 && !vehicleActive ? pagePath : null);
  }, [pagePath]);
  useNoIndexWhen(Boolean(pagePath) && vaciaEn === pagePath);

  // El buscador del header refleja el término que está aplicado en la URL.
  useEffect(() => {
    if (query !== searchQuery) setSearchQuery(query);
    // Solo debe reaccionar al término de la URL, no a lo que el usuario está tecleando.
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <PedidoTallerBar />
      <PartsCatalogView
        onBackToStore={nav.goHome}
        onQuickView={nav.goProduct}
        onOpenQuote={openQuote}
        activeVehicle={activeVehicle}
        initialCatalogFilter={filter}
        initialSearchQuery={query}
        initialPage={resultsPage}
        initialShowAll={showAll}
        initialAdvancedFilters={advanced}
        onVehicleChange={setActiveVehicle}
        onNavigationStateChange={syncUrl}
        onResultsChange={onResultsChange}
        catalogPage={page}
        showPageLinks={esPublico}
        pageHref={page ? (n) => catalogPageUrl(page, n) : undefined}
      />
    </>
  );
}
