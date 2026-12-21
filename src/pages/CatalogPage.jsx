import React, { useEffect, useRef } from 'react';
import PartsCatalogView from '../components/PartsCatalogView';
import PedidoTallerBar from '../components/PedidoTallerBar';
import { useAutosDelComprador } from '../hooks/useAutosDelComprador';
import { vehiculoActivo } from '../utils/garage/acciones';
import { useMarketplace } from '../context/MarketplaceContext';
import { useAppNavigation } from '../routes/useAppNavigation';
import { useCatalogUrlState } from '../routes/useCatalogUrlState';
import { useDocumentTitle } from '../routes/useDocumentTitle';

export default function CatalogPage() {
  const nav = useAppNavigation();
  const { activeVehicle, setActiveVehicle, openQuote, searchQuery, setSearchQuery } = useMarketplace();

  const { filter, query, page, showAll, advanced, syncUrl } = useCatalogUrlState();

  // Sin un vehículo elegido viene puesto el auto en uso del Garage, una vez; se puede quitar o cambiar (como en la app).
  const { enUso } = useAutosDelComprador(!activeVehicle);
  const autoPuesto = useRef(false);
  useEffect(() => {
    if (autoPuesto.current || activeVehicle || !enUso) return;
    autoPuesto.current = true;
    setActiveVehicle(vehiculoActivo(enUso));
  }, [enUso, activeVehicle, setActiveVehicle]);

  useDocumentTitle(query
    ? `Búsqueda: ${query}`
    : (filter?.subcategory || filter?.category || 'Catálogo de repuestos'));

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
        initialPage={page}
        initialShowAll={showAll}
        initialAdvancedFilters={advanced}
        onVehicleChange={setActiveVehicle}
        onNavigationStateChange={syncUrl}
      />
    </>
  );
}
