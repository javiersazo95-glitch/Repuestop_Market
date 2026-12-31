import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CarFront, Check } from 'lucide-react';
import * as Vista from './vista';
import VehicleBrandLogo from './VehicleBrandLogo';
import { yaSeAvisoDelPlan } from '../utils/limitePlan';
import { getVehicleBrandsApi, updateStoreSpecialistBrandsApi } from '../services/api';

// Las piezas de la vista son JSX sin tipos: TypeScript da por obligatorias todas sus propiedades.
const { Aviso, BarraBuscar, Cargando, ErrorVista, HojaVista, SinResultados } = Vista as unknown as Record<string, React.ComponentType<Record<string, unknown>>>;

export type VehicleBrandOption = {
  id: number;
  nombre: string;
};

export type SpecialistBrandsManagerProps = {
  sellerId?: string;
  initialBrands?: VehicleBrandOption[];
  onBrandsChange?: (brands: VehicleBrandOption[]) => void;
  /** Solo conserva la selección local; el formulario padre la enviará al crear la tienda. */
  selectionOnly?: boolean;
  /** Dentro del formulario de un servicio de taller: sin el texto dirigido a tiendas. */
  forWorkshop?: boolean;
};

const EMPTY_BRANDS: VehicleBrandOption[] = [];

function uniqueSortedBrands(brands: VehicleBrandOption[]): VehicleBrandOption[] {
  return [...new Map(brands.map((brand) => [brand.id, brand])).values()].sort((left, right) =>
    left.nombre.localeCompare(right.nombre, 'es', { sensitivity: 'base' })
  );
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export default function SpecialistBrandsManager({
  sellerId,
  initialBrands = EMPTY_BRANDS,
  onBrandsChange,
  selectionOnly = false,
  forWorkshop = false,
}: SpecialistBrandsManagerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [savedBrands, setSavedBrands] = useState<VehicleBrandOption[]>(() => uniqueSortedBrands(initialBrands));
  const [availableBrands, setAvailableBrands] = useState<VehicleBrandOption[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    setSavedBrands(uniqueSortedBrands(initialBrands));
  }, [initialBrands]);

  const brandById = useMemo(() => {
    return new Map(
      uniqueSortedBrands([...savedBrands, ...availableBrands]).map((brand) => [brand.id, brand])
    );
  }, [availableBrands, savedBrands]);

  const selectedBrands = useMemo(
    () =>
      selectedIds
        .map((id) => brandById.get(id))
        .filter((brand): brand is VehicleBrandOption => Boolean(brand)),
    [brandById, selectedIds]
  );

  const filteredBrands = useMemo(() => {
    const query = normalizeSearch(search);
    if (!query) return availableBrands;
    return availableBrands.filter((brand) => normalizeSearch(brand.nombre).includes(query));
  }, [availableBrands, search]);

  const openManager = async () => {
    setSelectedIds(savedBrands.map((brand) => brand.id));
    setSearch('');
    setSaveError('');
    setLoadError(null);
    setIsOpen(true);

    if (availableBrands.length > 0) return;

    setIsLoading(true);
    try {
      const catalog = await getVehicleBrandsApi();
      const list = Array.isArray(catalog) ? catalog : [];
      setAvailableBrands(uniqueSortedBrands(list));
    } catch (error: any) {
      setLoadError(error?.message || 'No pudimos cargar el listado de marcas.');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleBrand = (brandId: number) => {
    setSelectedIds((current) =>
      current.includes(brandId)
        ? current.filter((id) => id !== brandId)
        : [...current, brandId]
    );
  };

  const handleSave = async () => {
    if (selectionOnly) {
      const nextBrands = uniqueSortedBrands(selectedBrands);
      setSavedBrands(nextBrands);
      setSelectedIds(nextBrands.map((brand) => brand.id));
      onBrandsChange?.(nextBrands);
      setIsOpen(false);
      return;
    }

    if (!sellerId) {
      setSaveError('No encontramos tu tienda. Vuelve a entrar a tu cuenta.');
      return;
    }

    setIsSaving(true);
    setSaveError('');
    try {
      await updateStoreSpecialistBrandsApi(sellerId, selectedIds);
      const nextBrands = uniqueSortedBrands(selectedBrands);
      setSavedBrands(nextBrands);
      setSelectedIds(nextBrands.map((brand) => brand.id));
      onBrandsChange?.(nextBrands);
      setIsOpen(false);
    } catch (error: any) {
      if (!yaSeAvisoDelPlan(error)) setSaveError(error?.message || 'No pudimos guardar las marcas. Inténtalo otra vez.');
    } finally {
      setIsSaving(false);
    }
  };

  const marca = (brand: VehicleBrandOption) => (
    <span key={brand.id} className="vp-marca"><VehicleBrandLogo brand={brand.nombre} title={brand.nombre} /> {brand.nombre}</span>
  );

  return (
    <div className="vp vp-marcas">
      {!forWorkshop && !selectionOnly && (
        <p className="vp-marcas-para">Di en qué marcas tienes más experiencia o stock: los compradores te encuentran más fácil. Puedes vender repuestos de cualquier marca igual.</p>
      )}
      {savedBrands.length > 0
        ? <div className="vp-marcas-lista">{savedBrands.map(marca)}</div>
        : <p className="vp-marcas-nada">{forWorkshop ? 'Déjalo vacío si atiendes todas las marcas.' : 'Aún no eliges marcas.'}</p>}
      <button type="button" className={`vp-boton ${savedBrands.length > 0 || forWorkshop ? 'is-suave' : ''}`} onClick={openManager}>
        <CarFront size={18} aria-hidden="true" /> {savedBrands.length > 0 ? 'Cambiar marcas' : 'Elegir marcas'}
      </button>

      {isOpen && (
        <HojaVista
          ancha className="vp-marcas-hoja" titulo="¿En qué marcas te especializas?" bajada="Toca todas las que quieras." fijo={isSaving} onCerrar={() => setIsOpen(false)}
          pie={(
            <>
              <p className="vp-marcas-cuenta" aria-live="polite">{selectedIds.length === 0 ? 'Ninguna elegida' : `${selectedIds.length} ${selectedIds.length === 1 ? 'marca elegida' : 'marcas elegidas'}`}</p>
              {saveError && <Aviso tono="rojo" icono={AlertCircle}>{saveError}</Aviso>}
              <button type="button" className="vp-boton is-suave" onClick={() => setIsOpen(false)} disabled={isSaving}>Cancelar</button>
              <button type="button" className="vp-boton" onClick={handleSave} disabled={isSaving || isLoading || Boolean(loadError)}>{isSaving ? 'Guardando…' : selectionOnly ? 'Listo' : 'Guardar marcas'}</button>
            </>
          )}
        >
          {isLoading ? <Cargando texto="Cargando las marcas…" /> : loadError ? <ErrorVista onReintentar={() => void openManager()}>{loadError}</ErrorVista> : (
            <>
              <BarraBuscar valor={search} onCambio={setSearch} placeholder="Busca una marca" />
              {filteredBrands.length === 0 ? <SinResultados que="esa marca" onLimpiar={() => setSearch('')} /> : (
                <div className="vp-marcas-opciones">
                  {filteredBrands.map((brand) => {
                    const puesta = selectedIds.includes(brand.id);
                    return (
                      <button type="button" key={brand.id} aria-pressed={puesta} onClick={() => toggleBrand(brand.id)}>
                        <VehicleBrandLogo brand={brand.nombre} title={brand.nombre} />
                        <span>{brand.nombre}</span>
                        <i aria-hidden="true"><Check size={14} strokeWidth={3.5} /></i>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </HojaVista>
      )}
    </div>
  );
}
