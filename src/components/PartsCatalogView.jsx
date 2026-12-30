import React, { useState, useEffect, useRef, useMemo, useDeferredValue, lazy, Suspense } from 'react';
import { useContarBusqueda } from '../services/visitasTienda';
import { useNavigate } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  Search, Filter, SlidersHorizontal, ShieldCheck, MapPin,
  X, CheckCircle2, RotateCcw,
  ChevronDown, ChevronLeft, ChevronRight, ShoppingCart, Car, Wrench, Layers, AlertCircle, Info, Tag, Globe,
  CarFront, RefreshCw, ArrowUpDown, LayoutGrid, Store, Package
} from 'lucide-react';
import CategoryIconTile from './CategoryIconTile';
import MarketplaceProductCard from './MarketplaceProductCard';
import ProductCardSkeleton from './skeletons/ProductCardSkeleton';
import { qk } from '../services/queryKeys';
import { matchesBackendCategory, useCategories } from '../data/categories';
import { usePartConditions } from '../data/productConditions';
import {
  getPartCategoriesApi, getPublicProductsApi, getVehicleCatalogPartsApi, getAddressesApi,
  getPartSubcategoriesApi, getPartBrandsApi,
  getVehicleCascadeOptionsApi, getPublishedFilterOptionsApi, getPublicPartOriginsApi, getCatalogFilterOptionsApi,
  getVehicleFilterOptionsApi
} from '../services/api';
import { adaptPage, adaptProduct, adaptCompatibleOffersPage } from '../services/adapters';
import { useScrollMemory } from '../routes/useScrollMemory';
import { sanitizePlateInput } from '../utils/vehicleLookup';
import { consultarPatente, revisarPatente, transmisionLabel } from '../utils/buscarVehiculo';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../hooks/useFavorites';
import TextSearchWithSuggestions from './TextSearchWithSuggestions';
import { isOtherVehicle, typedVehicle, typedYear, useVehicleSuggestions } from '../hooks/useVehicleSuggestions';
import SheetSelect from './SheetSelect';
import { useIsMobile } from '../hooks/useIsMobile';
import PaginationBar from './PaginationBar';
import { CatalogPageIntro, CatalogPageLinks } from './CatalogPageBlocks';
import { SIN_SUBCATEGORIA, SIN_SUBCATEGORIA_ID, SIN_SUBCATEGORIA_LABEL } from '../utils/catalogSinSubcategoria';
import CategoryBrowserMobile from './CategoryBrowserMobile';
import CategoryBrowserWeb from './CategoryBrowserWeb';
import { auctionDetailPath, ROUTES } from '../routes/paths';
import { usePartAssistant } from '../context/PartAssistantContext';
import { RepuestinAvatar } from './assistant/AssistantBits';
import { orderPrefill, toAssistantContext } from '../utils/partAssistant';
import '../styles/catalog-app-mobile.css';
import '../styles/catalogo-vivo.css';
import PortadaVista from './vivo/PortadaVista';
import { dichoCatalogo, consejosCatalogo } from '../data/repuestinMarket';

const CreateAuctionModal = lazy(() => import('./CreateAuctionModal'));

const normalizeNameKey = (value) => String(value || '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Cuantos repuestos se muestran en la vitrina de entrada, cuando todavia no hay
 * ningun filtro aplicado. Es una consulta acotada; el catalogo paginado completo
 * NO se consulta hasta que el usuario elige un contexto.
 */
// La vitrina inicial combina publicaciones Top y recientes en una sola grilla.
// Los repuestos promocionados se anteponen al entrar con “Recomendados”; después se completa
// con el orden que corresponde al filtro seleccionado.

/**
 * Tope de resultados navegables por paginacion. Igual que MercadoLibre (que corta
 * cerca de los 2.000), la idea no es esconder inventario sino empujar a refinar:
 * el OFFSET de Postgres se degrada en paginas profundas y nadie llega a la 800.
 * El buscador y los filtros siguen alcanzando cualquier producto.
 */
const MAX_PAGINATED_RESULTS = 1000;

const CATEGORY_COUNT_FORMATTER = new Intl.NumberFormat('es-CL');

/**
 * Tope del control de precio. `PRICE_CEILING` es a la vez el maximo del deslizador y el
 * valor "sin tope": al llegar ahi no se manda `precioMax` y el filtro queda apagado, para
 * no excluir en silencio los repuestos que valen mas que el maximo del control.
 */
const PRICE_CEILING = 1000000;
const PRICE_STEP = 5000;
const PRICE_PRESETS = [20000, 50000, 100000, 300000];

/**
 * Categoría publicada que corresponde a una de NAVIGATION_CATEGORIES: por id, por `slug` del
 * mantenedor y, si el backend aun no lo manda, por nombre (ver `matchesBackendCategory`).
 */
function findPublishedCategory(filterSource, cat) {
  return (filterSource?.categorias || []).find((c) => String(c.id) === String(cat.id)
    || matchesBackendCategory(cat, c));
}

/**
 * Si el valor elegido ya no tiene publicaciones (llega desde la URL o cambió otro filtro), se
 * mantiene en la lista sin conteo: el desplegable no queda en blanco y se puede quitar.
 */
function keepSelected(options, value, label) {
  if (!value || options.some((option) => option.value === String(value))) return options;
  return [{ value: String(value), label: label || String(value) }, ...options];
}

/**
 * Un paso de la cascada marca → modelo → año → versión, con solo lo que tiene repuestos
 * publicados como compatibles. Si falla, la lista queda vacía en vez de romper el panel.
 */
function useVehicleCascadeStep(params, enabled) {
  const { data = null } = useQuery({
    queryKey: qk.vehicleCascadeOptions(params),
    queryFn: async ({ signal }) => {
      try {
        return await getVehicleCascadeOptionsApi({ ...params, signal });
      } catch {
        return null;
      }
    },
    enabled,
    staleTime: 1000 * 60 * 5,
  });
  return data;
}

const formatCLP = (value) => `$${Number(value || 0).toLocaleString('es-CL')}`;

/**
 * Desplegable con buscador para listas largas (Tienda y Comuna del panel de filtros), igual
 * que el selector de la app: cerrado ocupa una sola línea, y desde 10 opciones muestra un
 * campo para acotar la lista. La opción elegida nunca desaparece al buscar.
 */
/**
 * Vehículo de su tarjeta (patente o filtro avanzado) en UNA línea compuesta, como en la app:
 * "Toyota Yaris 2018 · 1.5 GLI · Automática · ABCD11". La grilla con una etiqueta por dato
 * partía la tarjeta en varias filas.
 */
function VehicleLine({ parts }) {
  const text = parts.filter(Boolean).join(' · ');
  return <p className="catalog-applied-card-sub" title={text}>{text}</p>;
}

function FilterSearchSelect({ label, icon, allLabel, options, value, onChange, searchPlaceholder, helper }) {
  const isMobile = useIsMobile();
  const [query, setQuery] = useState('');
  if (isMobile) {
    return (
      <div className="filter-section-group compact-select-section filter-search-select">
        <label className="filter-group-label">{icon} {label}</label>
        <SheetSelect label={label} placeholder={allLabel} options={options} value={value} onChange={onChange} searchable />
        {helper && <small className="filter-search-select-help">{helper}</small>}
      </div>
    );
  }
  const normalized = normalizeNameKey(query);
  const visible = normalized
    ? options.filter((option) => option.value === value || normalizeNameKey(option.label).includes(normalized))
    : options;
  return (
    <div className="filter-section-group compact-select-section filter-search-select">
      <label className="filter-group-label">{icon} {label}</label>
      {options.length >= 10 && (
        <input
          type="search"
          className="filter-search-select-input"
          placeholder={searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={searchPlaceholder}
        />
      )}
      <select value={value} onChange={(e) => onChange(e.target.value)} className="sidebar-select-input" aria-label={label}>
        <option value="">{allLabel}</option>
        {visible.map((option) => (
          <option key={option.value} value={option.value}>
            {option.count != null ? `${option.label} (${option.count})` : option.label}
          </option>
        ))}
      </select>
      {normalized && visible.length === 0 && <small className="filter-search-select-help">Sin resultados para “{query.trim()}”</small>}
      {helper && !normalized && <small className="filter-search-select-help">{helper}</small>}
    </div>
  );
}

export default function PartsCatalogView({
  onQuickView,
  onOpenQuote: _onOpenQuote,
  activeVehicle: initialActiveVehicle,
  initialCatalogFilter = null,
  initialSearchQuery = '',
  initialPage = 1,
  initialShowAll = false,
  initialAdvancedFilters = null,
  onVehicleChange,
  onNavigationStateChange,
  // Vista de una tienda (StorePublicProfileView): el mismo catálogo con sus mismos filtros,
  // acotado a esa tienda. La tienda no se puede quitar y el carrusel de categorías y la
  // vitrina no aplican (siempre hay contexto: la tienda).
  lockedStoreId = null,
  storeName = '',
  storeLogo = '',
  onResultsChange,
  // Página fija de categoría o pieza que se está viendo (`src/data/catalogPages.js`), si los enlaces
  // entre esas páginas van al pie, y la dirección de cada página de resultados.
  catalogPage = null,
  showPageLinks = false,
  pageHref,
}) {
  const embedded = Boolean(lockedStoreId);
  // Categorias y condiciones del mantenedor, con el respaldo local de siempre.
  const { NAVIGATION_CATEGORIES, CAROUSEL_CATEGORIES, HEADER_CATEGORIES, CATEGORY_VISUALS } = useCategories();
  const PART_CONDITIONS = usePartConditions();
  // Los filtros avanzados que trae la URL (al volver de la ficha de un repuesto, recargar o
  // abrir un enlace compartido). Solo siembran el estado inicial: despues manda el panel.
  const [initialAdvanced] = useState(() => initialAdvancedFilters || {});
  const isMobileLayout = useIsMobile();

  // La fila de búsqueda, filtro y orden queda fija bajo el header al hacer scroll (móvil). El
  // header también es fijo y su alto cambia (menú, avisos), así que se mide en vivo.
  const mobileActionsRef = useRef(null);
  const [mobileActionsStuck, setMobileActionsStuck] = useState(false);
  useEffect(() => {
    const header = document.querySelector('header');
    if (!header) return undefined;
    const root = document.documentElement;
    const update = () => root.style.setProperty('--catalog-sticky-top', `${Math.round(header.getBoundingClientRect().height)}px`);
    update();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : null;
    observer?.observe(header);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--catalog-sticky-top');
    };
  }, []);
  useEffect(() => {
    const row = mobileActionsRef.current;
    if (!row || !isMobileLayout) return undefined;
    const check = () => {
      const top = parseFloat(getComputedStyle(row).top) || 0;
      setMobileActionsStuck(row.getBoundingClientRect().top <= top + 1 && window.scrollY > 0);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    return () => window.removeEventListener('scroll', check);
  }, [isMobileLayout]);
  const [activeVehicle, setActiveVehicle] = useState(initialActiveVehicle);
  const [patentInput, setPatentInput] = useState('');
  const [patentError, setPatentError] = useState('');
  const [patentSearching, setPatentSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState(initialSearchQuery);
  useContarBusqueda(lockedStoreId, searchQuery);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  // "Ver todos los repuestos": pide el listado paginado completo aunque no haya filtros.
  // Solo por accion explicita (boton o ?todos=1): la entrada a /repuestos sigue siendo la
  // vitrina acotada, que no dispara la consulta sobre todo el inventario.
  const [showAllProducts, setShowAllProducts] = useState(initialShowAll);
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const [selectedCategory, setSelectedCategory] = useState(initialCatalogFilter?.category || 'TODAS');
  const [selectedSubcategory, setSelectedSubcategory] = useState(initialCatalogFilter?.subcategory || 'TODAS');
  // Despacho rápido sigue fuera del panel: es el único de los filtros originales que no
  // tiene campo en el backend, así que filtrarlo daría resultados falsos.
  // Compatibilidad de vehículo elegida a mano (para quien no tiene la patente a mano).
  // La marca se guarda con id y nombre: el catálogo de modelos se pide por id, pero el
  // filtro del catálogo público compara por NOMBRE (`compatibilidadMarca`).
  const [vehicleBrandId, setVehicleBrandId] = useState(initialAdvanced.vehicleBrandId || '');
  const [vehicleBrandName, setVehicleBrandName] = useState(initialAdvanced.vehicleBrandName || '');
  const [vehicleModel, setVehicleModel] = useState(initialAdvanced.vehicleModel || '');
  const [vehicleYear, setVehicleYear] = useState(initialAdvanced.vehicleYear || '');
  // Versiones (opcional, una o varias): ids de filas del catalogo separados por comas. Regla del
  // 5-oct: es el unico filtro que distingue un GLI de otro; el backend trae exactamente esas
  // versiones mas lo publicado sin version.
  const [vehicleVersionIds, setVehicleVersionIds] = useState(initialAdvanced.vehicleVersionIds || '');
  // Marca del repuesto (Bosch, Brembo, Valeo…). Es `marcaId` del endpoint, distinto de
  // la marca del vehículo: una es quién fabrica la pieza y la otra para qué auto sirve.
  const [partBrandId, setPartBrandId] = useState(initialAdvanced.partBrandId || '');
  // Condición técnica y origen de fabricación. Vuelven al panel ahora que el endpoint los
  // acepta como parámetro: antes se filtraban en el cliente sobre la página actual, y además
  // comparaban contra etiquetas ("Nuevo OEM Original") que el dato real nunca tuvo.
  const [selectedCondition, setSelectedCondition] = useState(initialAdvanced.condition || '');
  const [selectedOrigin, setSelectedOrigin] = useState(initialAdvanced.origin || '');
  // Tienda y comuna de los filtros avanzados (igual que la app): viajan al servidor como
  // `proveedorId` y `comunaId`, sobre todo el catálogo y no sobre la página cargada.
  const [selectedStoreId, setSelectedStoreId] = useState(lockedStoreId ? String(lockedStoreId) : (initialAdvanced.storeId || ''));
  useEffect(() => {
    if (lockedStoreId) setSelectedStoreId(String(lockedStoreId));
  }, [lockedStoreId]);
  const [selectedComunaId, setSelectedComunaId] = useState(initialAdvanced.comunaId || '');
  // Modalidad de compra como interruptor: encendido deja SOLO los que se venden a cotizacion.
  // Antes eran tres opciones con un "Todos los Repuestos" que prometia ver el catalogo entero
  // -justo lo que la vitrina evita- y que al tocarlo no cambiaba nada.
  const [onlyQuoteOnly, setOnlyQuoteOnly] = useState(Boolean(initialAdvanced.quoteOnly));
  const [onlyCompatible, setOnlyCompatible] = useState(!!initialActiveVehicle && initialAdvanced.onlyCompatible !== false);
  const [minPrice, setMinPrice] = useState(initialAdvanced.minPrice || 0);
  const [maxPrice, setMaxPrice] = useState(
    initialAdvanced.maxPrice && initialAdvanced.maxPrice < PRICE_CEILING ? initialAdvanced.maxPrice : PRICE_CEILING
  );
  // El deslizador se mueve contra un borrador local y solo se confirma al soltarlo:
  // `maxPrice` viaja al servidor, asi que arrastrarlo dispararia una consulta por pixel.
  const [priceDraft, setPriceDraft] = useState(maxPrice);
  const [minPriceDraft, setMinPriceDraft] = useState(minPrice > 0 ? String(minPrice) : '');
  const [sortBy, setSortBy] = useState(initialAdvanced.sort || 'relevancia');
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [itemsPerPage, setItemsPerPage] = useState(initialAdvanced.perPage || 12);

  // Lo que cambia en la URL desde fuera (buscador del header, enlace de categoria, boton atras) se
  // adopta durante el render y no en un efecto: asi el efecto que escribe la URL ya ve el estado
  // nuevo. Con efectos escribia el estado viejo sobre la URL nueva y ambos se pisaban sin parar
  // hasta "Maximum update depth exceeded" (produccion, 29-nov).
  const urlCategory = initialCatalogFilter?.category || 'TODAS';
  const urlSubcategory = initialCatalogFilter?.subcategory || 'TODAS';
  // El auto también llega así desde el buscador del header. Sin auto en la URL se conserva el del panel.
  const urlVehicle = ['vehicleBrandId', 'vehicleBrandName', 'vehicleModel', 'vehicleYear', 'vehicleVersionIds'].map((field) => initialAdvancedFilters?.[field] || '');
  const urlState = { category: urlCategory, subcategory: urlSubcategory, query: initialSearchQuery, page: initialPage, vehicle: [...urlVehicle, initialAdvancedFilters?.onlyCompatible === false].join('|') };
  const [seenUrl, setSeenUrl] = useState(urlState);
  const categoryChanged = seenUrl.category !== urlCategory || seenUrl.subcategory !== urlSubcategory;
  if (categoryChanged || seenUrl.query !== initialSearchQuery || seenUrl.page !== initialPage || seenUrl.vehicle !== urlState.vehicle) {
    setSeenUrl(urlState);
    if (categoryChanged) {
      setSelectedCategory(urlCategory);
      setSelectedSubcategory(urlSubcategory);
    }
    if (seenUrl.query !== initialSearchQuery) setSearchQuery(initialSearchQuery);
    if (seenUrl.page !== initialPage) setCurrentPage(initialPage);
    if (seenUrl.vehicle !== urlState.vehicle && urlVehicle.some(Boolean)) {
      [setVehicleBrandId, setVehicleBrandName, setVehicleModel, setVehicleYear, setVehicleVersionIds].forEach((set, index) => set(urlVehicle[index]));
      if (initialAdvancedFilters.onlyCompatible === false) setOnlyCompatible(false);
    }
  }

  const selectCarouselCategory = (category) => {
    const matchedHeader = HEADER_CATEGORIES.find((h) => h.id === category.id);
    const targetCategory = matchedHeader ? matchedHeader.id : category.nombre;
    setSelectedCategory(targetCategory);
    setSelectedSubcategory('TODAS');
    setCurrentPage(1);
  };

  const { user, isLoggedIn } = useAuth();
  const navigate = useNavigate();
  const [needModalOpen, setNeedModalOpen] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites(user?.userId ?? user?.id);
  const [filterByMyComuna, setFilterByMyComuna] = useState(Boolean(initialAdvanced.myComunaId));
  const [myComunaId, setMyComunaId] = useState(initialAdvanced.myComunaId || null);
  const [myComunaNombre, setMyComunaNombre] = useState(initialAdvanced.myComunaName || '');
  const [comunaLookupStatus, setComunaLookupStatus] = useState('idle');
  const [comunaNotice, setComunaNotice] = useState('');
  // La comuna elegida en el panel manda sobre "Mi comuna".
  const activeComunaId = selectedComunaId || (filterByMyComuna ? myComunaId : null);

  const handleToggleComunaFilter = async () => {
    if (filterByMyComuna) {
      setFilterByMyComuna(false);
      setComunaNotice('');
      return;
    }
    if (!isLoggedIn || !user?.userId) {
      setComunaNotice('Inicia sesión y registra una comuna en tu perfil para usar este filtro.');
      return;
    }
    if (myComunaId) {
      setFilterByMyComuna(true);
      return;
    }
    setComunaLookupStatus('loading');
    try {
      const addresses = await getAddressesApi(user.userId);
      const principal = (Array.isArray(addresses) ? addresses : []).find((address) => address.esPrincipal) || addresses?.[0];
      if (!principal?.comunaId) {
        setComunaNotice('Registra una comuna en tu perfil para usar este filtro.');
        return;
      }
      setMyComunaId(principal.comunaId);
      setMyComunaNombre(principal.comunaNombre || 'mi comuna');
      setFilterByMyComuna(true);
    } catch (err) {
      setComunaNotice(err.message || 'No pudimos obtener tu comuna.');
    } finally {
      setComunaLookupStatus('idle');
    }
  };

  // Solo se ofrecen ordenamientos que el backend sabe resolver: `mapSortableField()`
  // acepta precio, createdAt, updatedAt y stock, y cualquier otro valor cae en silencio
  // a `precio`. "Mas vendidos" y "Mayor descuento" se ordenaban despues en el cliente,
  // o sea sobre las 12 filas de la pagina, no sobre el catalogo.
  const backendSort = useMemo(() => {
    switch (sortBy) {
      case 'precio-asc': return 'precio,asc';
      case 'precio-desc': return 'precio,desc';
      case 'recientes': return 'createdAt,desc';
      case 'relevancia':
      default:
        // Al lanzar no hay ventas ni calificaciones, asi que el stock es la unica senal
        // real que tiene el catalogo. Antes era `updatedAt,desc`, que ademas de no
        // recomendar nada era casi lo mismo que "Mas Recientes": `updatedAt` se mueve con
        // cualquier edicion del vendedor.
        return 'stock,desc';
    }
  }, [sortBy]);
  // Con vehiculo (patente o marca/modelo/anio/version del panel), "relevancia" no manda orden: el
  // backend usa su regla (compatible con Top, compatible, universal con Top, universal; en cada
  // grupo lo mas vendido primero). Los demas ordenes se aplican dentro de cada grupo.
  const vehicleSort = sortBy === 'relevancia' ? undefined : backendSort;

  // Lista de categorías persistidas en el backend para resolver IDs reales
  const { data: backendCategories = [], isFetched: categoriesFetched } = useQuery({
    queryKey: qk.categories(),
    queryFn: async ({ signal }) => {
      const list = await getPartCategoriesApi({ signal });
      return Array.isArray(list) ? list : [];
    },
    staleTime: 1000 * 60 * 30,
  });

  const activeCategoryId = useMemo(() => {
    if (selectedCategory === 'TODAS') return initialCatalogFilter?.categoryId || undefined;
    // Cruce por slug (CatalogoOpcionDTO lo trae desde el mantenedor) y por nombre como respaldo.
    const headerCategory = HEADER_CATEGORIES.find((h) => h.id === selectedCategory);
    const matched = backendCategories.find((c) => (headerCategory && matchesBackendCategory(headerCategory, c))
      || normalizeNameKey(c.nombre) === normalizeNameKey(selectedCategory));
    return matched?.id || initialCatalogFilter?.categoryId || undefined;
  }, [HEADER_CATEGORIES, selectedCategory, backendCategories, initialCatalogFilter?.categoryId]);

  // Las subcategorías del panel son nombres fijos de `HEADER_CATEGORIES`, pero el endpoint
  // filtra por `subcategoriaId`. Se resuelve el id real contra el catálogo del backend para
  // que el filtro lo aplique la base de datos y no el navegador sobre la página actual.
  const { data: backendSubcategories = [], isFetched: subcategoriesFetched } = useQuery({
    queryKey: qk.subcategories(activeCategoryId),
    queryFn: async () => {
      const list = await getPartSubcategoriesApi(activeCategoryId);
      return Array.isArray(list) ? list : [];
    },
    enabled: Boolean(activeCategoryId),
    staleTime: 1000 * 60 * 30,
  });

  const activeSubcategoryId = useMemo(() => {
    if (selectedSubcategory === 'TODAS') return initialCatalogFilter?.subcategoryId || undefined;
    if (selectedSubcategory === SIN_SUBCATEGORIA) return SIN_SUBCATEGORIA_ID;
    const subcategorySlug = HEADER_CATEGORIES.find((h) => h.id === selectedCategory)?.subcategorySlugs?.[selectedSubcategory];
    const matched = (subcategorySlug && backendSubcategories.find((sub) => sub.slug === subcategorySlug))
      || backendSubcategories.find((sub) => normalizeNameKey(sub.nombre) === normalizeNameKey(selectedSubcategory));
    return matched?.id || initialCatalogFilter?.subcategoryId || undefined;
  }, [HEADER_CATEGORIES, selectedCategory, selectedSubcategory, backendSubcategories, initialCatalogFilter?.subcategoryId]);

  // Compatibilidad del panel: cada desplegable ofrece solo marcas, modelos, años y versiones
  // con repuestos publicados registrados como compatibles, con su conteo. Antes eran el catálogo
  // completo de vehículos y una lista fija de años, y se podía elegir un auto sin nada publicado.
  // En la vista de una tienda se acota a lo que publica esa tienda.
  const cascadeStoreId = lockedStoreId ? String(lockedStoreId) : undefined;
  const cascadeBrands = useVehicleCascadeStep({ proveedorId: cascadeStoreId }, true);
  const cascadeModels = useVehicleCascadeStep(
    { proveedorId: cascadeStoreId, marcaId: vehicleBrandId },
    Boolean(vehicleBrandId),
  );
  const cascadeYears = useVehicleCascadeStep(
    { proveedorId: cascadeStoreId, marcaId: vehicleBrandId, modelo: vehicleModel },
    Boolean(vehicleBrandId && vehicleModel),
  );
  const cascadeVersions = useVehicleCascadeStep(
    { proveedorId: cascadeStoreId, marcaId: vehicleBrandId, modelo: vehicleModel, anio: vehicleYear },
    Boolean(vehicleBrandId && vehicleModel && vehicleYear),
  );
  const vehicleBrands = cascadeBrands?.marcas || [];

  // Marcas de repuesto. El endpoint acota por NOMBRE de categoría, así que al haber una
  // categoría elegida solo se ofrecen las marcas que fabrican piezas de esa familia.
  const activeCategoryName = useMemo(() => {
    if (selectedCategory === 'TODAS') return undefined;
    const matched = backendCategories.find((c) => c.id === activeCategoryId);
    return matched?.nombre || undefined;
  }, [selectedCategory, backendCategories, activeCategoryId]);

  const { data: partBrands = [] } = useQuery({
    queryKey: qk.brands(activeCategoryName),
    queryFn: async () => {
      const list = await getPartBrandsApi(activeCategoryName);
      return Array.isArray(list) ? list : [];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Orígenes de fabricación presentes en el catálogo. `MarcaRepuesto.paisOrigen` es texto
  // libre, así que la lista la sirve el backend ya descompuesta y deduplicada.
  // Tiendas y comunas de todo el catálogo publicado, no de los productos ya cargados.
  const { data: catalogFilterOptions = { tiendas: [], comunas: [] } } = useQuery({
    queryKey: qk.catalogFilterOptions(),
    queryFn: async ({ signal }) => {
      try {
        const data = await getCatalogFilterOptionsApi({ signal });
        return {
          tiendas: Array.isArray(data?.tiendas) ? data.tiendas : [],
          comunas: Array.isArray(data?.comunas) ? data.comunas : [],
        };
      } catch {
        return { tiendas: [], comunas: [] };
      }
    },
    staleTime: 1000 * 60 * 5,
  });
  const storeFilterOptions = useMemo(() => catalogFilterOptions.tiendas.map((store) => ({
    value: String(store.id),
    label: store.comuna ? `${store.nombre} · ${store.comuna}` : store.nombre,
  })), [catalogFilterOptions.tiendas]);
  const comunaFilterOptions = useMemo(() => catalogFilterOptions.comunas.map((comuna) => ({
    value: String(comuna.id),
    label: comuna.region ? `${comuna.nombre} · ${comuna.region}` : comuna.nombre,
  })), [catalogFilterOptions.comunas]);

  const { data: partOrigins = [] } = useQuery({
    queryKey: qk.partOrigins(),
    queryFn: async ({ signal }) => {
      try {
        const list = await getPublicPartOriginsApi({ signal });
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },
    staleTime: 1000 * 60 * 30,
  });

  // Si hay un vehículo activo con catalogoId del backend y el filtro de compatibilidad está encendido,
  // consultamos el motor de cruce relacional /vehiculos-catalogo/{id}/repuestos directamente.
  const isVehicleCatalogSearch = Boolean(onlyCompatible && activeVehicle?.catalogoId);

  // Regla del 4-oct: con patente, cada filtro avanzado ofrece solo lo que existe en el universo
  // compatible con el auto (categorias, marcas, condicion, origen, tiendas, comunas, precio y
  // modalidad). Sin patente, o mientras carga, se usan los catalogos completos.
  const { data: vehicleFilters = null } = useQuery({
    // En la vista de una tienda, acotadas a la tienda y al vehiculo a la vez.
    queryKey: qk.vehicleFilterOptions(activeVehicle?.catalogoId, activeVehicle?.anio, cascadeStoreId),
    queryFn: async ({ signal }) => {
      try {
        return await getVehicleFilterOptionsApi(activeVehicle.catalogoId, {
          anio: activeVehicle.anio, proveedorId: cascadeStoreId, signal,
        });
      } catch {
        return null;
      }
    },
    enabled: isVehicleCatalogSearch,
    staleTime: 1000 * 60 * 5,
  });
  const scopedFilters = isVehicleCatalogSearch && vehicleFilters ? vehicleFilters : null;
  /**
   * Compatibilidad enviada al servidor. Manda el vehículo activo (patente) cuando lo hay y
   * no se resolvió por `catalogoId`; si no, mandan los selectores manuales del panel.
   * El backend compara la marca por nombre en minúsculas, así que sirve tal cual venga del
   * catálogo ("TOYOTA") o del cruce por patente ("Toyota").
   */
  const usaVehiculoActivo = Boolean(onlyCompatible && activeVehicle && !isVehicleCatalogSearch);
  const compatibilidadMarca = usaVehiculoActivo
    ? activeVehicle.marca || undefined
    : vehicleBrandName || undefined;
  const compatibilidadModelo = usaVehiculoActivo
    ? activeVehicle.modelo || undefined
    : vehicleModel || undefined;
  const compatibilidadAnio = usaVehiculoActivo
    ? activeVehicle.anio || undefined
    : vehicleYear || undefined;
  const compatibilidadVersionIds = usaVehiculoActivo ? undefined : vehicleVersionIds || undefined;
  // Con vehiculo el backend ordena por grupos de compatibilidad y ventas: "relevancia" no manda
  // orden (el `stock,desc` del catalogo general lo pisaria dentro de cada grupo).
  const catalogSort = (compatibilidadMarca || compatibilidadModelo) ? vehicleSort : backendSort;

  // Sin patente, las opciones de los filtros salen del catálogo publicado (acotado al vehículo
  // del panel y a la tienda, como el listado), con su conteo: no se ofrece nada que devuelva
  // cero. Con patente mandan las del universo compatible (`scopedFilters`). Mientras cargan,
  // o si fallan, quedan los catálogos completos de antes, sin conteo.
  const publishedFilterParams = {
    proveedorId: lockedStoreId ? String(lockedStoreId) : undefined,
    compatibilidadMarca,
    compatibilidadModelo,
    compatibilidadAnio,
    compatibilidadVersionIds,
  };
  const { data: publishedFilters = null } = useQuery({
    queryKey: qk.publishedFilterOptions(publishedFilterParams),
    queryFn: async ({ signal }) => {
      try {
        return await getPublishedFilterOptionsApi({ ...publishedFilterParams, signal });
      } catch {
        return null;
      }
    },
    enabled: !isVehicleCatalogSearch,
    staleTime: 1000 * 60 * 5,
    placeholderData: keepPreviousData,
  });
  const filterSource = isVehicleCatalogSearch ? scopedFilters : publishedFilters;

  // Cuántos repuestos publicados tiene cada categoría y subcategoría, para el navegador del celular (como la app).
  // Con patente salen del universo compatible con el vehículo (`filterSource`): los contadores bajan.
  const countsSource = filterSource || publishedFilters;
  // Lo publicado en todo el catálogo (o lo compatible con el vehículo), para la cifra de la portada.
  const catalogPublishedTotal = useMemo(() => (countsSource?.categorias || []).reduce((sum, c) => sum + (Number(c.productos) || 0), 0), [countsSource]);
  const browserCounts = useMemo(() => Object.fromEntries(HEADER_CATEGORIES.map((cat) => {
    const published = findPublishedCategory(countsSource, cat);
    const subs = (countsSource?.subcategorias || []).filter((sub) => published && String(sub.categoriaId) === String(published.id));
    return [cat.id, {
      // Con los contadores cargados, lo que no aparece tiene 0 repuestos (el explorador lo apaga); mientras cargan, no se sabe.
      loaded: Boolean(countsSource),
      count: published?.productos,
      subs: Object.fromEntries(subs.map((sub) => [normalizeNameKey(sub.nombre), sub.productos])),
    }];
  })), [HEADER_CATEGORIES, countsSource]);

  const visibleNavigationCategories = useMemo(() => {
    if (!filterSource) return NAVIGATION_CATEGORIES;
    return NAVIGATION_CATEGORIES.map((cat) => {
      const backendCategory = findPublishedCategory(filterSource, cat);
      const isSelected = selectedCategory === cat.id || selectedCategory === cat.nombre;
      if (!backendCategory && !isSelected) return null;
      const subCounts = new Map((filterSource.subcategorias || [])
        .filter((sub) => backendCategory && sub.categoriaId === backendCategory.id)
        .map((sub) => [normalizeNameKey(sub.nombre), sub.productos]));
      const subcategories = (cat.subcategories || []).filter((name) => subCounts.has(normalizeNameKey(name))
        || (isSelected && selectedSubcategory === name));
      return {
        ...cat,
        count: backendCategory?.productos,
        subcategories,
        subcategoryCounts: Object.fromEntries(subcategories.map((name) => [name, subCounts.get(normalizeNameKey(name))])),
      };
    }).filter(Boolean);
  }, [NAVIGATION_CATEGORIES, filterSource, selectedCategory, selectedSubcategory]);

  // Ids publicados de la categoría y subcategoría elegidas, con el mismo cruce por id o nombre
  // del panel; si no aparecen en lo publicado, los ids resueltos contra el catálogo maestro.
  const publishedCategoryId = useMemo(() => {
    if (selectedCategory === 'TODAS') return activeCategoryId;
    const navCategory = NAVIGATION_CATEGORIES.find((cat) => selectedCategory === cat.id || selectedCategory === cat.nombre);
    return (navCategory && findPublishedCategory(filterSource, navCategory)?.id) ?? activeCategoryId;
  }, [NAVIGATION_CATEGORIES, filterSource, selectedCategory, activeCategoryId]);
  const publishedSubcategoryId = useMemo(() => {
    if (selectedSubcategory === 'TODAS') return activeSubcategoryId;
    if (selectedSubcategory === SIN_SUBCATEGORIA) return undefined;
    const sub = (filterSource?.subcategorias || []).find((item) => String(item.categoriaId) === String(publishedCategoryId)
      && normalizeNameKey(item.nombre) === normalizeNameKey(selectedSubcategory));
    return sub?.id ?? activeSubcategoryId;
  }, [filterSource, selectedSubcategory, publishedCategoryId, activeSubcategoryId]);

  // Marca del repuesto con lo publicado y su conteo dentro de lo elegido: con subcategoría, las
  // marcas de esa subcategoría; con categoría, las de la categoría; si no, todas. Sin datos
  // publicados (cargando o error) queda el cruce maestro categoría→marca, sin conteo.
  const visiblePartBrands = useMemo(() => {
    if (!filterSource) return partBrands;
    const byGroup = (list, groupId) => (list || [])
      .filter((brand) => String(brand.grupoId) === String(groupId));
    if (selectedSubcategory !== 'TODAS' && selectedSubcategory !== SIN_SUBCATEGORIA && publishedSubcategoryId != null && filterSource.marcasPorSubcategoria) {
      return byGroup(filterSource.marcasPorSubcategoria, publishedSubcategoryId);
    }
    if (selectedCategory !== 'TODAS' && publishedCategoryId != null && filterSource.marcasPorCategoria) {
      return byGroup(filterSource.marcasPorCategoria, publishedCategoryId);
    }
    return filterSource.marcas || [];
  }, [filterSource, partBrands, selectedCategory, selectedSubcategory, publishedCategoryId, publishedSubcategoryId]);

  const conditionCounts = filterSource
    ? new Map((filterSource.condicionesConteo || (filterSource.condiciones || []).map((nombre) => ({ nombre })))
      .map((condition) => [String(condition.nombre).toUpperCase(), condition.productos]))
    : null;
  const visibleConditions = conditionCounts
    ? PART_CONDITIONS
      .filter((condition) => conditionCounts.has(condition.value) || selectedCondition === condition.value)
      .map((condition) => ({ ...condition, count: conditionCounts.get(condition.value) }))
    : PART_CONDITIONS;

  const visibleOrigins = filterSource
    ? (filterSource.origenesConteo || (filterSource.origenes || []).map((nombre) => ({ nombre })))
      .map((origin) => ({ value: origin.nombre, label: origin.nombre, count: origin.productos }))
    : partOrigins.map((origin) => ({ value: origin, label: origin }));

  const visibleStoreOptions = useMemo(() => keepSelected(filterSource
    ? (filterSource.tiendas || []).map((store) => ({
      value: String(store.id),
      label: store.comuna ? `${store.nombre} · ${store.comuna}` : store.nombre,
      count: store.productos,
    }))
    : storeFilterOptions,
  selectedStoreId,
  storeFilterOptions.find((option) => option.value === String(selectedStoreId))?.label),
  [filterSource, storeFilterOptions, selectedStoreId]);
  // El conteo de una comuna es cuántas tiendas con publicaciones tiene.
  const visibleComunaOptions = useMemo(() => keepSelected(filterSource
    ? (filterSource.comunas || []).map((comuna) => ({
      value: String(comuna.id),
      label: comuna.region ? `${comuna.nombre} · ${comuna.region}` : comuna.nombre,
      count: comuna.tiendas,
    }))
    : comunaFilterOptions,
  selectedComunaId,
  comunaFilterOptions.find((option) => option.value === String(selectedComunaId))?.label),
  [filterSource, comunaFilterOptions, selectedComunaId]);
  // Rango de precio de lo publicado en el alcance actual, con o sin patente: ambos modos
  // descartan los atajos bajo el mínimo y muestran el mismo aviso.
  const scopedMinPrice = filterSource?.precioMin != null ? Number(filterSource.precioMin) : null;
  const scopedMaxPrice = filterSource?.precioMax != null ? Number(filterSource.precioMax) : null;
  const priceRangeLead = (isVehicleCatalogSearch || compatibilidadMarca)
    ? 'Para tu vehículo'
    : (lockedStoreId ? 'En esta tienda' : 'En el catálogo');
  const visiblePricePresets = scopedMinPrice != null
    ? PRICE_PRESETS.filter((preset) => preset >= scopedMinPrice)
    : PRICE_PRESETS;
  // En la ficha de una tienda el interruptor siempre está: se cotiza con ella lo que no tiene precio publicado.
  const showQuoteOnlyFilter = Boolean(lockedStoreId) || !filterSource || filterSource.hayCotizacion || onlyQuoteOnly;

  /**
   * El catálogo paginado NO se consulta sin contexto. Entrar a /repuestos y disparar un
   * scan + COUNT(*) sobre todo el inventario visible es lo que no escala a 20k productos,
   * y además una pared de repuestos sin relación no le sirve a nadie. Sin contexto se
   * muestra la vitrina de entrada (categorías con conteo real + destacados acotados).
   */
  const hasActiveContext = Boolean(
    showAllProducts
    || deferredSearchQuery?.trim()
    || selectedCategory !== 'TODAS'
    || activeCategoryId
    || activeComunaId
    // Con una patente (o vehículo) activo se muestran de inmediato los repuestos compatibles, también en escritorio.
    // La consulta va paginada desde el servidor (12/24/36 por página): nunca se trae todo de una vez.
    || (onlyCompatible && activeVehicle)
    || onlyQuoteOnly
    || selectedCondition
    || selectedOrigin
    || vehicleBrandName
    || vehicleModel
    || vehicleYear
    || partBrandId
    || selectedStoreId
    || minPrice > 0
    || maxPrice < PRICE_CEILING
  );

  // Escritorio sin filtros: el explorador de categorías (fotos a la izquierda, subcategorías a la derecha) reemplaza a la
  // barra de categorías, los filtros avanzados y la grilla. Al elegir una subcategoría (o filtrar) vuelve la vista de siempre.
  const showWebBrowser = !isMobileLayout && !hasActiveContext && !embedded;

  /**
   * Categoría y subcategoría llegan como nombre y se traducen a id contra el catálogo
   * del backend. Sin esperar esa resolución, entrar por `/repuestos?categoria=aceite`
   * disparaba primero la consulta SIN filtro (justo la que no queremos) y recién después
   * la filtrada. Se espera a que el catálogo respondió; si el nombre no existe allá,
   * `isFetched` igual libera la consulta y simplemente no se aplica ese filtro.
   */
  const filtersResolved =
    (selectedCategory === 'TODAS' || categoriesFetched)
    && (selectedSubcategory === 'TODAS' || !activeCategoryId || subcategoriesFetched);

  // Consulta paginada real en el servidor
  const {
    data: catalogData = { items: [], total: 0, totalPages: 1, page: 0 },
    isLoading: productsQueryLoading,
    error: productsQueryError,
    isSuccess: productsLoaded,
    isPlaceholderData: productsArePrevious,
  } = useQuery({
    queryKey: isVehicleCatalogSearch
      ? qk.vehicleCompatibleProducts(activeVehicle.catalogoId, {
          anio: activeVehicle.anio || undefined,
          sort: vehicleSort,
          page: currentPage - 1,
          size: itemsPerPage,
          texto: deferredSearchQuery?.trim() || undefined,
          categoriaId: activeCategoryId,
          subcategoriaId: activeSubcategoryId,
          marcaId: partBrandId || undefined,
          condicion: selectedCondition || undefined,
          origen: selectedOrigin || undefined,
          comunaId: activeComunaId,
        proveedorId: selectedStoreId || undefined,
          soloCotizacion: onlyQuoteOnly ? true : undefined,
          precioMin: minPrice > 0 ? minPrice : undefined,
          precioMax: maxPrice < PRICE_CEILING ? maxPrice : undefined,
        })
      : qk.products({
          page: currentPage - 1,
          size: itemsPerPage,
          texto: deferredSearchQuery?.trim() || undefined,
          categoryId: activeCategoryId,
          subcategoriaId: activeSubcategoryId,
          comunaId: activeComunaId,
        proveedorId: selectedStoreId || undefined,
          compatibilidadMarca,
          compatibilidadModelo,
          compatibilidadAnio,
          compatibilidadVersionIds,
          marcaId: partBrandId || undefined,
          condicion: selectedCondition || undefined,
          origen: selectedOrigin || undefined,
          precioMin: minPrice > 0 ? minPrice : undefined,
          precioMax: maxPrice < PRICE_CEILING ? maxPrice : undefined,
          sort: catalogSort,
          soloCotizacion: onlyQuoteOnly ? true : undefined,
        }),
    enabled: hasActiveContext && filtersResolved,
    // Al cambiar de pagina la queryKey cambia y, sin esto, `catalogData` cae al valor por
    // defecto mientras llega la respuesta: `totalPages` valdria 1 por un instante y el clamp
    // de mas abajo devolveria al usuario a la pagina 1. Ademas evita que el grid parpadee.
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      if (isVehicleCatalogSearch) {
        const data = await getVehicleCatalogPartsApi(activeVehicle.catalogoId, {
          anio: activeVehicle.anio || undefined,
          sort: vehicleSort,
          page: currentPage - 1,
          size: itemsPerPage,
          texto: deferredSearchQuery?.trim() || undefined,
          categoriaId: activeCategoryId,
          subcategoriaId: activeSubcategoryId,
          marcaId: partBrandId || undefined,
          condicion: selectedCondition || undefined,
          origen: selectedOrigin || undefined,
          comunaId: activeComunaId,
        proveedorId: selectedStoreId || undefined,
          soloCotizacion: onlyQuoteOnly ? true : undefined,
          precioMin: minPrice > 0 ? minPrice : undefined,
          precioMax: maxPrice < PRICE_CEILING ? maxPrice : undefined,
          signal,
        });
        return adaptCompatibleOffersPage(data);
      }

      const data = await getPublicProductsApi({
        page: currentPage - 1,
        size: itemsPerPage,
        texto: deferredSearchQuery?.trim() || undefined,
        categoriaId: activeCategoryId,
        subcategoriaId: activeSubcategoryId,
        comunaId: activeComunaId,
        proveedorId: selectedStoreId || undefined,
        compatibilidadMarca,
        compatibilidadModelo,
        compatibilidadAnio,
        compatibilidadVersionIds,
        marcaId: partBrandId || undefined,
        condicion: selectedCondition || undefined,
        origen: selectedOrigin || undefined,
        precioMin: minPrice > 0 ? minPrice : undefined,
        precioMax: maxPrice < PRICE_CEILING ? maxPrice : undefined,
        soloCotizacion: onlyQuoteOnly ? true : undefined,
        sort: catalogSort,
        signal,
      });
      const adapted = adaptPage(data, adaptProduct);
      return {
        items: adapted.items,
        total: adapted.total,
        totalPages: adapted.totalPages,
        page: adapted.page,
      };
    },
  });

  // Sin vitrina de "Recién publicados": sin categoría, patente ni búsqueda no se carga ningún repuesto (evita cargas
  // grandes y simultáneas); el comprador entra por el navegador de categorías.

  // Mientras se traducen categoría y subcategoría la consulta aún no parte y `isLoading` es falso:
  // sin esto, al entrar por una categoría se alcanzaba a ver «No encontramos piezas».
  const productsLoading = productsQueryLoading || (hasActiveContext && !filtersResolved);

  const products = catalogData.items;
  // Opciones de los desplegables en el formato { value, label } de SheetSelect.
  // `count` son las publicaciones de cada opción; SheetSelect lo muestra solo en la lista.
  const vehicleBrandOptions = keepSelected(
    vehicleBrands.map((brand) => ({ value: String(brand.id), label: brand.nombre, count: brand.productos })),
    vehicleBrandId, vehicleBrandName,
  );
  const vehicleModelOptions = keepSelected(
    (cascadeModels?.modelos || []).map((model) => ({ value: model.nombre, label: model.nombre, count: model.productos })),
    vehicleModel, vehicleModel,
  );
  const vehicleYearOptions = keepSelected(
    (cascadeYears?.anios || []).map((year) => ({ value: String(year.id ?? year.nombre), label: String(year.nombre), count: year.productos })),
    vehicleYear, vehicleYear,
  );
  const vehicleVersionOptions = String(vehicleVersionIds || '').split(',').filter(Boolean).reduce(
    (options, id) => keepSelected(options, id, `Versión ${id}`),
    (cascadeVersions?.versiones || []).map((version) => ({ value: String(version.id), label: version.nombre, count: version.productos })),
  );
  const partBrandOptions = keepSelected(
    visiblePartBrands.map((brand) => ({ value: String(brand.id), label: brand.nombre, count: brand.productos })),
    partBrandId, [...(filterSource?.marcas || []), ...partBrands]
      .find((brand) => String(brand.id) === String(partBrandId))?.nombre,
  );
  const originOptions = keepSelected(visibleOrigins, selectedOrigin, selectedOrigin);
  // Al volver de la ficha de un repuesto el scroll se devuelve cuando el listado ya esta pintado.
  useScrollMemory(hasActiveContext ? filtersResolved && !productsLoading : true);
  const totalProducts = catalogData.total;
  useEffect(() => {
    if (!onResultsChange || productsLoading) return;
    onResultsChange({
      total: totalProducts,
      vehicleActive: Boolean(activeVehicle && onlyCompatible),
      // El servidor respondió por estos filtros: con un error `total` también vale 0.
      confirmed: productsLoaded && !productsArePrevious,
    });
  }, [onResultsChange, productsLoading, productsLoaded, productsArePrevious, totalProducts, activeVehicle, onlyCompatible]);
  // Paginación acotada: se navegan hasta MAX_PAGINATED_RESULTS resultados. Más allá,
  // el usuario debe refinar (categoría, patente, texto) en vez de pasar páginas.
  const maxNavigablePages = Math.max(1, Math.ceil(MAX_PAGINATED_RESULTS / itemsPerPage));
  const totalPages = Math.min(Math.max(1, catalogData.totalPages), maxNavigablePages);
  const isResultSetTruncated = totalProducts > MAX_PAGINATED_RESULTS;
  const productsError = productsQueryError ? (productsQueryError.message || 'No se pudo cargar el catálogo de repuestos.') : null;

  const [openFilterSections, setOpenFilterSections] = useState({
    category: true,
    subcategory: true,
    vehicle: true,
    condition: true,
    price: true,
  });
  const [expandedCategories, setExpandedCategories] = useState({});

  const keepCompatibleOffRef = useRef(initialAdvanced.onlyCompatible === false);
  useEffect(() => {
    setActiveVehicle(initialActiveVehicle);
    if (initialActiveVehicle) {
      // Al volver con el filtro del vehiculo quitado (`compatible=0`) se respeta esa decision.
      if (keepCompatibleOffRef.current) keepCompatibleOffRef.current = false;
      else setOnlyCompatible(true);
    }
  }, [initialActiveVehicle]);

  // El borrador ya está en el render actual (cada `onChange` re-renderiza), así que
  // confirmar es copiarlo tal cual al estado que alimenta la consulta.
  // Bajar el máximo por debajo del mínimo dejaría un rango invertido (cero resultados sin
  // explicación), así que el mínimo lo acompaña hacia abajo.
  const applyMaxPrice = (value) => {
    setMaxPrice(value);
    if (minPrice > value) {
      setMinPrice(value);
      setMinPriceDraft(value > 0 ? String(value) : '');
    }
  };

  const commitPriceDraft = () => applyMaxPrice(priceDraft);

  /**
   * Precio mínimo. Se acota al techo y nunca puede superar al máximo vigente: un rango
   * invertido devuelve cero resultados sin que se vea por qué, así que se corrige al vuelo
   * y el campo se reescribe con el valor que efectivamente se aplicó.
   */
  const commitMinPrice = () => {
    const parsed = Number(minPriceDraft);
    if (!minPriceDraft.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setMinPrice(0);
      setMinPriceDraft('');
      return;
    }
    const applied = Math.min(Math.max(0, Math.round(parsed)), maxPrice, PRICE_CEILING);
    setMinPrice(applied);
    setMinPriceDraft(String(applied));
  };

  const applyPricePreset = (value) => {
    setPriceDraft(value);
    applyMaxPrice(value);
  };

  const toggleFilterSection = (section) => {
    setOpenFilterSections((current) => ({ ...current, [section]: !current[section] }));
  };

  /**
   * Busca el vehiculo de la patente. Es solo de la patente: el texto del buscador ("pastilla")
   * es otra busqueda y se mantiene. Antes compartia un "modo" con el buscador de texto, y despues
   * de buscar por texto la patente se mandaba como texto (?q=DLZP74) y reemplazaba lo escrito.
   */
  const handlePatentSearch = async (rawValue) => {
    const revision = revisarPatente(rawValue);
    if (revision.error) {
      setPatentError(revision.error);
      return;
    }
    setPatentError('');
    setPatentSearching(true);
    setPatentInput(revision.patente);
    const { vehiculo, error } = await consultarPatente(revision.patente);
    setPatentSearching(false);
    if (error) {
      setActiveVehicle(null);
      setPatentError(error);
      return;
    }
    setActiveVehicle(vehiculo);
    onVehicleChange?.(vehiculo);
    setOnlyCompatible(true);
  };

  // La lista de marcas de repuesto se acota a la categoría elegida, así que al cambiar de
  // categoría la marca seleccionada puede dejar de existir en el desplegable: si quedara
  // puesta, el `marcaId` seguiría viajando y el filtro se vería vacío sin motivo visible.
  const categoryNameRef = useRef(null);
  useEffect(() => {
    if (!categoriesFetched) return;
    if (categoryNameRef.current === null) {
      categoryNameRef.current = activeCategoryName ?? '';
      return;
    }
    if (categoryNameRef.current === (activeCategoryName ?? '')) return;
    categoryNameRef.current = activeCategoryName ?? '';
    setPartBrandId('');
  }, [activeCategoryName, categoriesFetched]);

  // Reset to page 1 when any filter changes.
  const previousFiltersRef = useRef(null);
  useEffect(() => {
    const signature = JSON.stringify([
      deferredSearchQuery, selectedCategory, selectedSubcategory, vehicleBrandName, vehicleModel,
      vehicleYear, vehicleVersionIds, partBrandId, selectedCondition, selectedOrigin, onlyQuoteOnly, onlyCompatible,
      minPrice, maxPrice, sortBy, itemsPerPage, selectedStoreId, selectedComunaId
    ]);
    const previous = previousFiltersRef.current;
    previousFiltersRef.current = signature;
    if (previous === null || previous === signature) return;
    setCurrentPage(1);
  }, [
    deferredSearchQuery, selectedCategory, selectedSubcategory, vehicleBrandName, vehicleModel,
    vehicleYear, vehicleVersionIds, partBrandId, selectedCondition, selectedOrigin, onlyQuoteOnly, onlyCompatible,
    minPrice, maxPrice, sortBy, itemsPerPage, selectedStoreId, selectedComunaId
  ]);

  /**
   * Ya no queda ningún filtro de cliente: las dos ramas (catálogo general y compatibilidad por
   * `catalogoId`) resuelven todo en la base de datos.
   *
   * No volver a agregar filtros aquí: operan sobre las filas de la página actual, así que el
   * contador de arriba y los resultados dejan de coincidir apenas hay más de una página.
   */
  const displayedProducts = products;

  // Repuestín, el asistente "¿No encuentras tu repuesto?" (como `app/(buyer)/categories.tsx`): se abre solo, una vez por
  // búsqueda, cuando no hay resultados; también a mano desde el catálogo. Parte con lo que ya se sabe: la subcategoría
  // elegida (o el texto buscado) y el vehículo (patente o filtro avanzado), para no volver a preguntarlo.
  const partAssistant = usePartAssistant();
  const assistantAutoKeyRef = useRef(null);
  const vehicleForAssistant = activeVehicle && onlyCompatible ? activeVehicle : null;
  const hasSubcategoryForAssistant = Boolean(activeSubcategoryId) && String(activeSubcategoryId) !== String(SIN_SUBCATEGORIA_ID);
  const subcategoryNameForAssistant = selectedSubcategory !== 'TODAS' && selectedSubcategory !== SIN_SUBCATEGORIA
    ? selectedSubcategory
    : (initialCatalogFilter?.subcategory || '');
  const assistantInitial = useMemo(() => ({
    repuesto: hasSubcategoryForAssistant && subcategoryNameForAssistant ? subcategoryNameForAssistant : String(deferredSearchQuery || '').trim(),
    subcategoriaId: hasSubcategoryForAssistant ? String(activeSubcategoryId) : '',
    categoriaId: hasSubcategoryForAssistant && activeCategoryId ? String(activeCategoryId) : '',
    catalogoId: vehicleForAssistant?.catalogoId ? String(vehicleForAssistant.catalogoId) : '',
    patente: vehicleForAssistant?.patente && vehicleForAssistant.patente !== 'MANUAL' ? String(vehicleForAssistant.patente) : '',
    marca: String((vehicleForAssistant ? vehicleForAssistant.marca : vehicleBrandName) || ''),
    modelo: String((vehicleForAssistant ? vehicleForAssistant.modelo : vehicleModel) || ''),
    anio: String((vehicleForAssistant ? vehicleForAssistant.anio : vehicleYear) || ''),
    version: String(vehicleForAssistant?.version || ''),
  }), [hasSubcategoryForAssistant, subcategoryNameForAssistant, deferredSearchQuery, activeSubcategoryId, activeCategoryId, vehicleForAssistant, vehicleBrandName, vehicleModel, vehicleYear]);
  // Solo con la consulta ya resuelta: antes de eso `products` está vacío sin que signifique "no hay resultados".
  const noResultsForAssistant = hasActiveContext && filtersResolved && !lockedStoreId && partAssistant.canAsk && !onlyQuoteOnly && !productsLoading && !productsError && displayedProducts.length === 0;
  useEffect(() => {
    if (!noResultsForAssistant) return undefined;
    const key = JSON.stringify([assistantInitial, activeCategoryId, selectedCondition, selectedOrigin, partBrandId, selectedComunaId, minPrice, maxPrice]);
    if (assistantAutoKeyRef.current === key) return undefined;
    const timer = setTimeout(() => {
      assistantAutoKeyRef.current = key;
      partAssistant.open(assistantInitial);
    }, 1200);
    return () => clearTimeout(timer);
  }, [noResultsForAssistant, assistantInitial, activeCategoryId, selectedCondition, selectedOrigin, partBrandId, selectedComunaId, minPrice, maxPrice, partAssistant]);
  // Dentro de una tienda no se abre solo: se ofrece, y lo que se pida va directo a ella.
  const openAssistant = () => partAssistant.open(lockedStoreId
    ? { ...assistantInitial, tiendaId: lockedStoreId, tiendaNombre: storeName, tiendaLogo: storeLogo }
    : assistantInitial);

  // Una URL con `?pagina=9999` (o bajar de 36 a 12 por página) puede dejar la página actual
  // fuera del tope navegable; se devuelve al último rango con resultados.
  //
  // Solo con datos ya cargados: durante un fetch `totalPages` puede no reflejar todavía el
  // conjunto real, y corregir sobre ese valor transitorio expulsa de la página recién pedida.
  useEffect(() => {
    if (!hasActiveContext || productsLoading || totalProducts === 0) return;
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [hasActiveContext, productsLoading, totalProducts, currentPage, totalPages]);

  const startIndex = totalProducts === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endIndex = Math.min(currentPage * itemsPerPage, totalProducts);

  useEffect(() => {
    onNavigationStateChange?.({
      category: selectedCategory === 'TODAS' ? null : selectedCategory,
      subcategory: selectedSubcategory === 'TODAS' ? null : selectedSubcategory,
      query: searchQuery,
      page: currentPage,
      showAll: showAllProducts,
      advanced: {
        vehicleBrandId,
        vehicleBrandName,
        vehicleModel,
        vehicleYear,
        vehicleVersionIds,
        partBrandId,
        condition: selectedCondition,
        origin: selectedOrigin,
        storeId: selectedStoreId,
        comunaId: selectedComunaId,
        myComunaId: filterByMyComuna ? myComunaId : null,
        myComunaName: filterByMyComuna ? myComunaNombre : null,
        quoteOnly: onlyQuoteOnly ? '1' : null,
        minPrice: minPrice > 0 ? minPrice : null,
        maxPrice: maxPrice < PRICE_CEILING ? maxPrice : null,
        sort: sortBy !== 'relevancia' ? sortBy : null,
        perPage: itemsPerPage !== 12 ? itemsPerPage : null,
        onlyCompatible: activeVehicle && !onlyCompatible ? '0' : null,
      },
    });
  }, [
    onNavigationStateChange, selectedCategory, selectedSubcategory, searchQuery, currentPage, showAllProducts,
    vehicleBrandId, vehicleBrandName, vehicleModel, vehicleYear, vehicleVersionIds, partBrandId,
    selectedCondition, selectedOrigin, selectedStoreId, selectedComunaId, filterByMyComuna, myComunaId,
    myComunaNombre, onlyQuoteOnly, minPrice, maxPrice, sortBy, itemsPerPage, activeVehicle, onlyCompatible,
  ]);

  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
      const controlBar = document.querySelector('.catalog-control-bar');
      if (controlBar) {
        controlBar.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
  };

  const handleResetFilters = () => {
    setShowAllProducts(false);
    setSearchQuery('');
    setSelectedCategory('TODAS');
    setSelectedSubcategory('TODAS');
    setVehicleBrandId('');
    setVehicleBrandName('');
    setVehicleModel('');
    setVehicleYear('');
    setVehicleVersionIds('');
    setPartBrandId('');
    setSelectedCondition('');
    setSelectedOrigin('');
    setSelectedStoreId(lockedStoreId ? String(lockedStoreId) : '');
    setSelectedComunaId('');
    setOnlyQuoteOnly(false);
    // El filtro de la patente manda: limpiar los filtros avanzados no lo quita. Para eso
    // esta el boton "Quitar filtro" del vehiculo.
    setOnlyCompatible(Boolean(activeVehicle));
    setMinPrice(0);
    setMinPriceDraft('');
    setMaxPrice(PRICE_CEILING);
    setPriceDraft(PRICE_CEILING);
    setSortBy('relevancia');
    setCurrentPage(1);
  };

  const handleApplyFilters = () => {
    setMobileFiltersOpen(false);
    requestAnimationFrame(() => document.querySelector('.catalog-parts-main')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const appliedFilterLabel = selectedSubcategory !== 'TODAS'
    ? (selectedSubcategory === SIN_SUBCATEGORIA ? SIN_SUBCATEGORIA_LABEL : selectedSubcategory)
    : selectedCategory !== 'TODAS'
      ? (NAVIGATION_CATEGORIES.find((category) => category.id === selectedCategory)?.nombre || selectedCategory)
      : null;

  // Solo movil (public-mobile.css): con una categoria elegida el carrusel de categorias se
  // pliega (339px sobre los resultados) y "Cambiar" lo vuelve a abrir. En escritorio no hay
  // reglas para estas clases.
  const [isPickingCategory, setIsPickingCategory] = useState(false);
  useEffect(() => { setIsPickingCategory(false); }, [selectedCategory, selectedSubcategory]);

  const clearAppliedCatalogFilter = () => {
    setSelectedCategory('TODAS');
    setSelectedSubcategory('TODAS');
  };

  /**
   * Pines de los filtros avanzados aplicados, visibles sobre los resultados: el comprador ve
   * por que se esta filtrando sin abrir el panel, y quita cada uno con su X. La categoria y el
   * vehiculo de la patente ya tienen su propio aviso arriba, y el vehiculo del panel va en su
   * tarjeta (como la patente en la app), asi que no se repiten como pines.
   */
  const labelOf = (options, value) => options.find((option) => option.value === String(value))?.label;
  const usesPanelVehicle = !(activeVehicle && onlyCompatible) && Boolean(vehicleBrandName || vehicleModel);
  const selectedVersionLabels = String(vehicleVersionIds || '').split(',').filter(Boolean)
    .map((id) => labelOf(vehicleVersionOptions, id) || id);
  const panelVehicleLabel = usesPanelVehicle
    ? [
      [vehicleBrandName, vehicleModel, vehicleYear].filter(Boolean).join(' '),
      selectedVersionLabels.length ? selectedVersionLabels.join(', ') : null,
    ].filter(Boolean).join(' · ')
    : '';
  const clearPanelVehicle = () => {
    setVehicleBrandId('');
    setVehicleBrandName('');
    setVehicleModel('');
    setVehicleYear('');
    setVehicleVersionIds('');
  };
  // "Cambiar": en movil abre el panel; en escritorio lleva a la seccion del panel.
  const openFiltersAt = (section) => {
    if (isMobileLayout) {
      setMobileFiltersOpen(true);
      return;
    }
    if (section) setOpenFilterSections((current) => ({ ...current, [section]: true }));
    requestAnimationFrame(() => document.getElementById('catalog-filter-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const appliedAdvancedFilters = [
    onlyQuoteOnly && { key: 'cotizar', label: 'Solo a cotizar', onRemove: () => setOnlyQuoteOnly(false) },
    partBrandId && {
      key: 'marca',
      label: `Marca: ${labelOf(partBrandOptions, partBrandId) || 'elegida'}`,
      onRemove: () => setPartBrandId(''),
    },
    selectedCondition && {
      key: 'condicion',
      label: PART_CONDITIONS.find((condition) => condition.value === selectedCondition)?.label || selectedCondition,
      onRemove: () => setSelectedCondition(''),
    },
    selectedOrigin && { key: 'origen', label: `Origen: ${selectedOrigin}`, onRemove: () => setSelectedOrigin('') },
    (minPrice > 0 || maxPrice < PRICE_CEILING) && {
      key: 'precio',
      label: minPrice > 0 && maxPrice < PRICE_CEILING
        ? `Precio: ${formatCLP(minPrice)} – ${formatCLP(maxPrice)}`
        : minPrice > 0 ? `Desde ${formatCLP(minPrice)}` : `Hasta ${formatCLP(maxPrice)}`,
      onRemove: () => {
        setMinPrice(0);
        setMinPriceDraft('');
        setMaxPrice(PRICE_CEILING);
        setPriceDraft(PRICE_CEILING);
      },
    },
    selectedStoreId && !lockedStoreId && {
      key: 'tienda',
      label: `Tienda: ${(labelOf(visibleStoreOptions, selectedStoreId) || 'elegida').split(' · ')[0]}`,
      onRemove: () => setSelectedStoreId(''),
    },
    selectedComunaId && {
      key: 'comuna',
      label: `Comuna: ${(labelOf(visibleComunaOptions, selectedComunaId) || 'elegida').split(' · ')[0]}`,
      onRemove: () => setSelectedComunaId(''),
    },
    !selectedComunaId && filterByMyComuna && {
      key: 'miComuna',
      label: `Mi comuna: ${myComunaNombre || 'registrada'}`,
      onRemove: () => setFilterByMyComuna(false),
    },
  ].filter(Boolean);
  const clearAppliedAdvancedFilters = () => appliedAdvancedFilters.forEach((filter) => filter.onRemove());
  const activeAdvancedCount = appliedAdvancedFilters.length + (panelVehicleLabel ? 1 : 0);

  // Sugerencias "para vehículo": el vehículo ya elegido en el panel manda; si no, el del texto.
  const vehicleSuggestions = useVehicleSuggestions(searchQuery, {
    vehicle: usesPanelVehicle ? { marca: vehicleBrandName || undefined, modelo: vehicleModel || undefined, anio: vehicleYear || undefined } : undefined,
  });
  const applyVehicleSuggestion = (suggestion, vehicle = { marca: suggestion.marca, modelo: suggestion.modelo, anio: typedYear(searchQuery) }) => {
    // Se busca el repuesto por su nombre y se filtra por el vehículo de la sugerencia, no la frase completa.
    setSearchQuery(suggestion.repuesto);
    const panelVehicle = usesPanelVehicle ? { marca: vehicleBrandName, modelo: vehicleModel } : null;
    if ((vehicle.marca || vehicle.modelo) && (!panelVehicle || isOtherVehicle(panelVehicle, vehicle))) {
      setVehicleBrandId('');
      setVehicleBrandName(vehicle.marca || '');
      setVehicleModel(vehicle.modelo || '');
      setVehicleYear(vehicle.anio ? String(vehicle.anio) : '');
      setVehicleVersionIds('');
      if (isOtherVehicle(activeVehicle, vehicle)) setOnlyCompatible(false);
    }
  };
  // Enter con el auto escrito ("amortiguador yaris"): igual que el buscador del header, la frase entera no está en ningún nombre.
  const submitTextSearch = async () => {
    const [best] = await vehicleSuggestions.settle({ anyVehicle: true });
    const vehicle = best ? typedVehicle(best, searchQuery) : null;
    if (vehicle) applyVehicleSuggestion(best, vehicle);
  };

  const renderCatalogTextSearch = (placeholder = 'Buscar repuestos') => (
      <TextSearchWithSuggestions
        value={searchQuery}
        onChange={setSearchQuery}
        vehicleSuggestions={vehicleSuggestions.suggestions}
        onSelectVehicleSuggestion={(suggestion) => applyVehicleSuggestion(suggestion)}
        onSubmit={submitTextSearch}
        suggestions={[
          ...NAVIGATION_CATEGORIES.map((category) => ({ label: category.nombre, type: 'category' })),
          ...products.map((product) => ({ label: product.titulo, type: 'product' })),
        ].filter((item) => item.label)}
        placeholder={placeholder}
      />
  );

  const handleOpenNeed = () => {
    if (!isLoggedIn) {
      if (window.confirm('Debes iniciar sesión para registrar un encargo de repuestos. ¿Deseas ir a tu cuenta?')) navigate(ROUTES.profile);
      return;
    }
    setNeedModalOpen(true);
  };

  const clearActiveVehicle = () => {
    setActiveVehicle(null);
    onVehicleChange?.(null);
    setOnlyCompatible(false);
    setPatentInput('');
  };

  const renderCatalogSearchControls = () => (
    <div className="catalog-showcase-search-controls catalog-post-category-filters">
      {renderCatalogTextSearch()}
      <div className="catalog-vehicle-location-filters">
        <div className="catalog-showcase-patente-control">
          {activeVehicle ? (
            <div className="catalog-showcase-vehicle-filter">
              <Car size={18} />
              <span><strong>{activeVehicle.marca} {activeVehicle.modelo}</strong>{activeVehicle.patente && activeVehicle.patente !== 'MANUAL' ? ` · ${activeVehicle.patente}` : ''}</span>
              <button type="button" onClick={clearActiveVehicle} title="Quitar filtro de vehículo"><X size={15} /> Quitar filtro</button>
            </div>
          ) : (
            <div className="catalog-quick-patente-bar">
              <CarFront size={18} className="patente-icon" />
              <input type="text" placeholder="Patente (ABCD-12)" aria-label="Ingresa tu patente" value={patentInput} onChange={(e) => { const sanitized = sanitizePlateInput(e.target.value); setPatentInput(sanitized); if (patentError) setPatentError(''); }} onKeyDown={(e) => e.key === 'Enter' && handlePatentSearch(patentInput)} className="patente-quick-input" maxLength={8} />
              <button type="button" className="btn-quick-patente-submit" onClick={() => handlePatentSearch(patentInput)} disabled={patentSearching}>{patentSearching ? <RefreshCw size={15} className="spin-icon" /> : 'Buscar'}</button>
              {patentError && <span className="quick-patente-error">{patentError}</span>}
            </div>
          )}
        </div>
        {!lockedStoreId && <div className="catalog-showcase-comuna-control">
          <button type="button" className={`btn-comuna-toggle-pill ${filterByMyComuna ? 'active' : ''}`} onClick={handleToggleComunaFilter} disabled={comunaLookupStatus === 'loading'}>
            <MapPin size={17} />
            <span>{comunaLookupStatus === 'loading' ? 'Buscando comuna…' : filterByMyComuna ? `En ${myComunaNombre || 'mi comuna'}` : 'Mi comuna'}</span>
          </button>
          {comunaNotice && <span className="quick-patente-error">{comunaNotice}</span>}
        </div>}
      </div>
    </div>
  );

  return (
    <div className={`parts-catalog-view-wrapper${embedded ? ' is-store-embedded' : ' es-vivo'}`}>
      <div className="container catalog-main-container">
        {catalogPage && isMobileLayout && <CatalogPageIntro page={catalogPage} conTitulo />}
        {/* En escritorio el título va en la portada. En el celular se había quitado y Google, que revisa esa versión, no encontraba ninguno. */}
        {showPageLinks && !catalogPage && isMobileLayout && <h1 className="cp-titulo-movil">Catálogo de repuestos</h1>}
        {embedded ? (
          <section className="catalog-showcase-carousel-wrapper store-catalog-toolbar-wrapper" aria-label={`Buscar en ${storeName || 'esta tienda'}`}>
            {/* Sin titulo, y sin patente: la de la tienda esta arriba, junto a sus pestañas. */}
            <div className="tv-buscar-texto">
              {renderCatalogTextSearch(activeVehicle ? `¿Qué repuesto buscas para tu ${activeVehicle.marca} ${activeVehicle.modelo}?` : '¿Qué repuesto buscas en esta tienda?')}
            </div>
          </section>
        ) : !isMobileLayout ? (
          <PortadaVista
            tono="catalogo"
            id="catalogo-titulo"
            etiqueta="Catálogo de repuestos"
            icono={Package}
            compacta={hasActiveContext}
            titulo={activeVehicle && onlyCompatible ? 'Repuestos para tu' : catalogPage ? `${catalogPage.h1[0]} ` : 'Encuentra el repuesto'}
            fuerte={activeVehicle && onlyCompatible ? [activeVehicle.marca, activeVehicle.modelo, activeVehicle.anio].filter(Boolean).join(' ') : catalogPage ? catalogPage.h1[1] : 'que le sirve a tu auto'}
            bajada="Repuestos originales y alternativos de casas verificadas, con envío a todo Chile."
            escena={{ foto: '/repuestos_warehouse_bg.jpg', punto: '50% 40%', consejos: consejosCatalogo }}
            repuestin={dichoCatalogo({
              vehiculo: activeVehicle && onlyCompatible ? activeVehicle : null,
              total: hasActiveContext ? totalProducts : undefined,
              cargando: productsLoading,
              buscando: Boolean(deferredSearchQuery?.trim()),
              categoria: selectedCategory !== 'TODAS',
            })}
            cifras={hasActiveContext ? null : [
              catalogPublishedTotal > 0 && { icono: Package, valor: catalogPublishedTotal, etiqueta: 'repuestos publicados' },
              { icono: LayoutGrid, valor: HEADER_CATEGORIES.length, etiqueta: 'categorías' },
            ]}
          >
            <div className="vm-buscador vm-buscador-catalogo">{renderCatalogSearchControls()}</div>
          </PortadaVista>
        ) : (
        <section className={`catalog-showcase-carousel-wrapper ${appliedFilterLabel ? 'has-category' : ''} ${isPickingCategory ? 'is-picking' : ''}`} aria-label="Explora por categorías">
            <div className="catalog-showcase-carousel-header">
              <div>
                <h2>¿Qué repuesto necesitas?</h2>
                <p>Ingresa tu patente para ver solo lo compatible con tu vehículo, o elige una categoría para empezar a filtrar.</p>
              </div>
            </div>
            {!showWebBrowser && <div className="category-showcase-carousel">
              <div className="category-carousel-viewport" role="region" aria-label="Categorías de repuestos; desliza para ver todas" tabIndex={0}>
                <div className="category-carousel-track">
                  {CAROUSEL_CATEGORIES.map((category) => {
                    const isSelected = selectedCategory === category.id || selectedCategory === category.nombre;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        className={`category-catalog-card ${isSelected ? 'active-selected' : ''}`}
                        data-category={category.id}
                        onClick={() => selectCarouselCategory(category)}
                      >
                        <div className="category-showcase-image">
                          <img src={category.image} alt="" />
                        </div>
                        <strong>{category.nombre}</strong>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>}
            {renderCatalogSearchControls()}
        </section>
        )}

        {catalogPage && !isMobileLayout && <CatalogPageIntro page={catalogPage} />}

        <div ref={mobileActionsRef} className={`catalog-mobile-actions-row ${mobileActionsStuck ? 'is-stuck' : ''}`}>
          {renderCatalogTextSearch(embedded && activeVehicle ? `Buscar para tu ${activeVehicle.modelo}` : 'Buscar repuestos')}
          <button type="button" className="catalog-mobile-filter-trigger" onClick={() => setMobileFiltersOpen(true)} aria-controls="catalog-filter-panel" aria-expanded={mobileFiltersOpen}><SlidersHorizontal size={18} /> Filtro{activeAdvancedCount > 0 && <span className="catalog-mobile-filter-count" aria-label={`${activeAdvancedCount} filtros aplicados`}>{activeAdvancedCount}</span>}</button>
          <label className="catalog-mobile-sort-trigger" title="Ordenar repuestos">
            <ArrowUpDown size={20} aria-hidden="true" />
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Ordenar repuestos">
              <option value="relevancia">Recomendados</option>
              <option value="recientes">Más Recientes</option>
              <option value="precio-asc">Precio: Menor a Mayor</option>
              <option value="precio-desc">Precio: Mayor a Menor</option>
            </select>
          </label>
        </div>

        {isMobileLayout && !hasActiveContext && !embedded && (
            <CategoryBrowserMobile
              categories={HEADER_CATEGORIES}
              visuals={CATEGORY_VISUALS}
              counts={browserCounts}
              normalizeKey={normalizeNameKey}
              onShowAll={() => {
                setShowAllProducts(true);
                setCurrentPage(1);
                requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
              }}
              onPick={({ category, subcategory }) => {
                setSelectedCategory(category.id);
                setSelectedSubcategory(subcategory || 'TODAS');
                setCurrentPage(1);
              }}
            />
          )}

        {/* Celular con «Ver todos los repuestos»: la tarjeta de la app con «Ver categorías» para volver al explorador. */}
        {isMobileLayout && showAllProducts && selectedCategory === 'TODAS' && !deferredSearchQuery?.trim() && (
          <div className="cbm-all-card" aria-label="Todos los repuestos">
            <span><LayoutGrid size={16} aria-hidden="true" /> <strong>Todos los repuestos</strong></span>
            <button type="button" onClick={() => { setShowAllProducts(false); setCurrentPage(1); }} aria-label="Volver a las categorías">Ver categorías</button>
          </div>
        )}

        {showWebBrowser && (
          <CategoryBrowserWeb
            categories={CAROUSEL_CATEGORIES}
            counts={browserCounts}
            normalizeKey={normalizeNameKey}
            vehicleLabel={activeVehicle && onlyCompatible ? [activeVehicle.marca, activeVehicle.modelo].filter(Boolean).join(' ') : ''}
            onShowAll={() => {
              setShowAllProducts(true);
              setCurrentPage(1);
              requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
            }}
            onPick={({ category, subcategory }) => {
              setSelectedCategory(category.id);
              setSelectedSubcategory(subcategory || 'TODAS');
              setCurrentPage(1);
              requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
            }}
          />
        )}

        {/* Como en la app: primero el vehículo, abajo los filtros extra y después los resultados. */}
        {/* En una tienda el vehiculo ya se muestra arriba, junto a «Cambiar patente». */}
        {!embedded && activeVehicle && onlyCompatible && (
          <section className="catalog-applied-card" aria-label={`Vehículo consultado: ${activeVehicle.marca} ${activeVehicle.modelo}`}>
            <div className="catalog-applied-card-header">
              <span className="catalog-applied-card-title"><Car size={16} aria-hidden="true" /> Vehículo consultado</span>
              <div className="catalog-applied-card-actions">
                <button type="button" className="catalog-applied-card-close" onClick={clearActiveVehicle} aria-label="Quitar filtro de vehículo consultado"><X size={18} /></button>
              </div>
            </div>
            <VehicleLine
              parts={[
                [activeVehicle.marca, activeVehicle.modelo, activeVehicle.anio].filter(Boolean).join(' '),
                activeVehicle.version,
                transmisionLabel(activeVehicle.transmision),
                activeVehicle.patente && activeVehicle.patente !== 'MANUAL' ? activeVehicle.patente : '',
              ]}
            />
          </section>
        )}

        {panelVehicleLabel && (
          <section className="catalog-applied-card" aria-label={`Vehículo filtrado: ${panelVehicleLabel}`}>
            <div className="catalog-applied-card-header">
              <span className="catalog-applied-card-title"><Car size={16} aria-hidden="true" /> Vehículo filtrado</span>
              <div className="catalog-applied-card-actions">
                <button type="button" className="catalog-applied-card-close" onClick={clearPanelVehicle} aria-label="Quitar filtro de vehículo"><X size={18} /></button>
                <button type="button" className="catalog-applied-card-change" onClick={() => openFiltersAt('vehicle')} aria-label="Cambiar vehículo filtrado">Cambiar <ChevronRight size={13} aria-hidden="true" /></button>
              </div>
            </div>
            <VehicleLine
              parts={[
                [vehicleBrandName, vehicleModel, vehicleYear].filter(Boolean).join(' '),
                selectedVersionLabels.join(', '),
              ]}
            />
          </section>
        )}

        {appliedAdvancedFilters.length > 0 && (
          <section className="catalog-applied-card" aria-label="Filtros aplicados">
            <div className="catalog-applied-card-header">
              <span className="catalog-applied-card-title"><SlidersHorizontal size={16} aria-hidden="true" /> Filtros aplicados</span>
              <div className="catalog-applied-card-actions">
                {appliedAdvancedFilters.length > 1 && (
                  <button type="button" className="catalog-applied-card-clear" onClick={clearAppliedAdvancedFilters} aria-label="Limpiar todos los filtros">Limpiar</button>
                )}
                <button type="button" className="catalog-applied-card-change" onClick={() => openFiltersAt(null)} aria-label="Cambiar filtros">Cambiar <ChevronRight size={13} aria-hidden="true" /></button>
              </div>
            </div>
            <ul className="catalog-applied-pins-list">
              {appliedAdvancedFilters.map((filter) => (
                <li key={filter.key}>
                  <span className="catalog-applied-pin">
                    <span>{filter.label}</span>
                    <button type="button" onClick={filter.onRemove} aria-label={`Quitar filtro ${filter.label}`}>
                      <X size={13} aria-hidden="true" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 2. Top Control Bar (Summary & Sort). Sin contexto no hay resultados que resumir ni ordenar. */}
        {hasActiveContext && (
          <div className="catalog-control-bar">
            <div className="control-bar-left-group">
              {!isMobileLayout && showAllProducts && (
                <button type="button" className="catalog-back-categories" onClick={() => { setShowAllProducts(false); setCurrentPage(1); }}>
                  <ChevronLeft size={15} aria-hidden="true" /> Volver a categorías
                </button>
              )}
              <div className="catalog-count-line">
                <div className="results-count-badge">
                  {activeVehicle && onlyCompatible ? (
                    <span><strong>{totalProducts}</strong> {totalProducts === 1 ? 'repuesto compatible' : 'repuestos compatibles'} con tu <strong>{activeVehicle.marca} {activeVehicle.modelo}</strong></span>
                  ) : (
                    <span><strong>{totalProducts}</strong> {totalProducts === 1 ? 'repuesto encontrado' : 'repuestos encontrados'}</span>
                  )}
                </div>
                {!lockedStoreId && partAssistant.canAsk && (
                  // Botón con presencia (no un enlace gris): antes la persona no notaba que se podía tocar y seguía de largo.
                  <button type="button" className="ra-entry-cta" onClick={openAssistant} aria-label="¿No encuentras tu repuesto? Pregúntale a Repuestín">
                    <span className="ra-entry-cta-avatar"><RepuestinAvatar size={26} /></span>
                    <span className="ra-entry-cta-copy">
                      <strong>¿No encuentras tu repuesto?</strong>
                      <small>Pregúntale a Repuestín y te ayuda a buscarlo</small>
                    </span>
                    <ChevronRight size={18} className="ra-entry-cta-arrow" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            <div className="control-bar-right-group">
              <div className="sort-dropdown-box">
                <span className="sort-label">Ordenar por:</span>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="sort-select-input">
                  <option value="relevancia">Recomendados</option>
                  <option value="recientes">Más Recientes</option>
                  <option value="precio-asc">Precio: Menor a Mayor</option>
                  <option value="precio-desc">Precio: Mayor a Menor</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {appliedFilterLabel && <div className="catalog-applied-filter-notice">
          <Filter size={15} /><span>Filtro aplicado: <strong>{appliedFilterLabel}</strong></span>
          <button type="button" className="catalog-mobile-category-summary" onClick={() => setIsPickingCategory((open) => !open)} aria-expanded={isPickingCategory}>{isPickingCategory ? 'Ocultar' : 'Cambiar'}</button>
          <button type="button" onClick={clearAppliedCatalogFilter}><X size={14} /> Quitar filtro</button>
        </div>}

        {mobileFiltersOpen && <button type="button" className="catalog-mobile-filter-backdrop" aria-label="Cerrar filtros" onClick={() => setMobileFiltersOpen(false)} />}

        {/* 3. Main 2-Column Content Layout (Technical Sidebar + Parts Grid). Sin filtros en escritorio lo reemplaza el explorador. */}
        {!showWebBrowser && <div className="catalog-content-grid catalog-main-content-grid">
          {/* Sidebar Technical Filters (Left 280px) */}
          <aside id="catalog-filter-panel" className={`catalog-sidebar-filters catalog-advanced-filter-panel ${mobileFiltersOpen ? 'mobile-filters-open' : ''}`} aria-label="Filtros del catálogo">
            <button type="button" className="catalog-mobile-filter-close" onClick={() => setMobileFiltersOpen(false)}><X size={19} /> Cerrar filtros</button>
            <div className="sidebar-filters-header">
              <div className="sidebar-title-group">
                <SlidersHorizontal size={25} />
                <span><strong>{embedded ? 'Filtros' : 'Filtros Avanzados'}</strong><small>Encuentra el repuesto exacto para tu vehículo</small></span>
              </div>

              <div className="filter-panel-header-actions">
                <button className="btn-reset-filters-mini" onClick={handleResetFilters}>
                  <RotateCcw size={15} />
                  <span>Limpiar</span>
                </button>
              </div>
            </div>

            {/* Filter 0: Modalidad de compra. Un interruptor, no tres opciones: el estado
                neutro es no filtrar, y no necesita una opcion propia que lo diga. */}
            {showQuoteOnlyFilter && <div className="filter-section-group">
              <label className="checkbox-filter-label">
                <input
                  type="checkbox"
                  checked={onlyQuoteOnly}
                  onChange={(e) => setOnlyQuoteOnly(e.target.checked)}
                />
                <span>
                  <strong>Solo a cotizar</strong>
                  <small><ShoppingCart size={12} /> Piezas sin precio publicado, que se cotizan con la tienda.</small>
                </span>
              </label>
            </div>}

            {/* Filter 1: Categoría del Repuesto */}
            <div className={`filter-section-group ${openFilterSections.category ? 'is-open' : 'is-collapsed'}`}>
              <button className="filter-group-toggle" type="button" onClick={() => toggleFilterSection('category')} aria-expanded={openFilterSections.category}>
                <span className="filter-group-label"><Layers size={13} /> Categoría del Repuesto</span><ChevronDown size={16} />
              </button>
              {openFilterSections.category && <div className="filter-options-list category-options-scroll">
                <button
                  className={`filter-option-btn ${selectedCategory === 'TODAS' ? 'active' : ''}`}
                  onClick={() => setSelectedCategory('TODAS')}
                >
                  <span className="filter-category-icon filter-category-icon-all"><Layers size={13} /></span>
                  <span className="filter-option-copy"><strong>Todas las Categorías</strong><small>Explorar todo el catálogo</small></span>
                  {selectedCategory === 'TODAS' && <CheckCircle2 size={18} className="check-active" />}
                </button>
                {visibleNavigationCategories.map((cat) => {
                  const isSelected = selectedCategory === cat.id;
                  const expanded = expandedCategories[cat.id] || isSelected;
                  return <div className="filter-category-tree" key={cat.id}>
                    <div className={`filter-option-btn ${isSelected ? 'active' : ''}`}>
                      <button type="button" className="filter-category-main-action" onClick={() => { setSelectedCategory(isSelected ? 'TODAS' : cat.id); setSelectedSubcategory('TODAS'); }}>
                        <CategoryIconTile iconName={cat.iconName} color={cat.color} size={9} className="filter-category-icon" />
                        <span className="filter-option-copy"><strong>{cat.nombre}{cat.count != null && <span className="filter-option-count"> ({CATEGORY_COUNT_FORMATTER.format(cat.count)})</span>}</strong></span>
                      </button>
                      <button
                        type="button"
                        className="filter-subcategory-toggle"
                        aria-label={`Mostrar subcategorías de ${cat.nombre}`}
                        onClick={() => {
                          const willExpand = !expandedCategories[cat.id];
                          setExpandedCategories((current) => ({ ...current, [cat.id]: willExpand }));
                          if (willExpand) {
                            setSelectedCategory(cat.id);
                            setSelectedSubcategory('TODAS');
                          }
                        }}
                      >
                        <ChevronDown size={16} className={expanded ? 'is-open' : ''} />
                      </button>
                    </div>
                    {expanded && <div className="filter-subcategory-branch">
                      {cat.subcategories.map((subcategory) => {
                        const isSubSelected = selectedSubcategory === subcategory;
                        return (
                          <button type="button" key={subcategory} className={`filter-subcategory-option ${isSubSelected ? 'active' : ''}`} onClick={() => { setSelectedCategory(cat.id); setSelectedSubcategory(isSubSelected ? 'TODAS' : subcategory); }}>
                            <span className="filter-subcategory-checkbox" aria-hidden="true" />
                            <span className="filter-subcategory-text">
                              {subcategory}
                              {cat.subcategoryCounts?.[subcategory] != null && <span className="filter-option-count"> ({CATEGORY_COUNT_FORMATTER.format(cat.subcategoryCounts[subcategory])})</span>}
                            </span>
                          </button>
                        );
                      })}
                    </div>}
                  </div>;
                })}
              </div>}
            </div>

            {/* Filter 4: Compatibilidad de vehículo (marca → modelo → año → versión opcional), para
                quien no tiene la patente a mano. Viajan como compatibilidadMarca/Modelo/Anio/VersionId.
                Cada paso ofrece solo lo que tiene repuestos publicados (`opciones-vehiculo`). */}
            <div className={`filter-section-group ${openFilterSections.vehicle ? 'is-open' : 'is-collapsed'}`}>
              <button className="filter-group-toggle" type="button" onClick={() => toggleFilterSection('vehicle')} aria-expanded={openFilterSections.vehicle}>
                <span className="filter-group-label"><Car size={13} /> Compatibilidad de Vehículo</span><ChevronDown size={16} />
              </button>
              {openFilterSections.vehicle && <div className="filter-stacked-selects">
                {activeVehicle && onlyCompatible && (
                  <p className="filter-select-note">
                    <Info size={12} /> Filtrando por tu {activeVehicle.marca} {activeVehicle.modelo}. Quítalo arriba para elegir otro a mano.
                  </p>
                )}
                <label className="filter-select-field">
                  <span>Marca</span>
                  <SheetSelect
                    label="Marca del vehículo"
                    searchable
                    placeholder="Todas las marcas"
                    options={vehicleBrandOptions}
                    value={vehicleBrandId}
                    disabled={Boolean(activeVehicle && onlyCompatible)}
                    onChange={(id) => {
                      const matched = vehicleBrandOptions.find((b) => b.value === id);
                      setVehicleBrandId(id);
                      setVehicleBrandName(matched?.label || '');
                      // Cambiar de marca invalida modelo, año y versión: la cascada es de esa marca.
                      setVehicleModel('');
                      setVehicleYear('');
                      setVehicleVersionIds('');
                    }}
                  />
                </label>
                <label className="filter-select-field">
                  <span>Modelo</span>
                  <SheetSelect
                    label="Modelo"
                    searchable
                    placeholder={vehicleBrandId ? 'Todos los modelos' : 'Elige una marca primero'}
                    options={vehicleModelOptions}
                    value={vehicleModel}
                    disabled={!vehicleBrandId || Boolean(activeVehicle && onlyCompatible)}
                    onChange={(model) => {
                      setVehicleModel(model);
                      // Los años y versiones ofrecidos son los del modelo: el elegido puede no existir en el nuevo.
                      setVehicleYear('');
                      setVehicleVersionIds('');
                    }}
                  />
                </label>
                <label className="filter-select-field">
                  <span>Año</span>
                  <SheetSelect
                    label="Año"
                    searchable
                    placeholder={vehicleModel ? 'Cualquier año' : 'Elige un modelo primero'}
                    options={vehicleYearOptions}
                    value={vehicleYear}
                    disabled={(!vehicleModel && !vehicleYear) || Boolean(activeVehicle && onlyCompatible)}
                    onChange={(year) => {
                      setVehicleYear(year);
                      // Las versiones dependen del año: la elegida puede no cubrir el nuevo.
                      setVehicleVersionIds('');
                    }}
                  />
                </label>
                <label className="filter-select-field">
                  <span>Versiones (opcional)</span>
                  <SheetSelect
                    label="Versiones"
                    multiple
                    searchable
                    placeholder={vehicleYear ? 'Todas las versiones' : 'Elige un año primero'}
                    options={vehicleVersionOptions}
                    value={vehicleVersionIds}
                    disabled={vehicleVersionOptions.length === 0 || Boolean(activeVehicle && onlyCompatible)}
                    onChange={setVehicleVersionIds}
                  />
                </label>
              </div>}
            </div>

            {/* Filter 5: Marca del Repuesto (`marcaId`). Es quién fabrica la pieza. */}
            <div className="filter-section-group compact-select-section">
              <label className="filter-group-label"><Wrench size={13} /> Marca del Repuesto</label>
              <SheetSelect
                label="Marca del repuesto"
                searchable
                placeholder={activeCategoryName ? `Todas las de ${activeCategoryName}` : 'Todas las marcas'}
                options={partBrandOptions}
                value={partBrandId}
                onChange={setPartBrandId}
              />
            </div>

            {/* Filter 6: Condición del repuesto. Viaja como `condicion`, con el vocabulario
                exacto que valida el backend. */}
            <div className={`filter-section-group ${openFilterSections.condition ? 'is-open' : 'is-collapsed'}`}>
              <button className="filter-group-toggle" type="button" onClick={() => toggleFilterSection('condition')} aria-expanded={openFilterSections.condition}>
                <span className="filter-group-label"><ShieldCheck size={13} /> Condición del Repuesto</span><ChevronDown size={16} />
              </button>
              {openFilterSections.condition && <div className="filter-options-list">
                <button
                  className={`filter-option-btn ${selectedCondition === '' ? 'active' : ''}`}
                  onClick={() => setSelectedCondition('')}
                >
                  <span className="filter-choice-dot">{selectedCondition === '' && <CheckCircle2 size={18} />}</span>
                  <span className="filter-option-copy"><strong>Original y Alternativo</strong><small>Todo el catálogo es repuesto nuevo</small></span>
                </button>
                {visibleConditions.map((condition) => (
                  <button
                    key={condition.value}
                    className={`filter-option-btn ${selectedCondition === condition.value ? 'active' : ''}`}
                    onClick={() => setSelectedCondition(selectedCondition === condition.value ? '' : condition.value)}
                  >
                    <span className="filter-choice-dot">{selectedCondition === condition.value && <CheckCircle2 size={18} />}</span>
                    <span className="filter-option-copy"><strong>{condition.label}{condition.count != null && <span className="filter-option-count"> ({CATEGORY_COUNT_FORMATTER.format(condition.count)})</span>}</strong><small>{condition.hint}</small></span>
                  </button>
                ))}
              </div>}
            </div>

            {/* Filter 7: Origen de Fabricación. La lista la sirve el backend (`/origenes`). */}
            <div className="filter-section-group compact-select-section">
              <label className="filter-group-label"><Globe size={13} /> Origen / Fabricación</label>
              <SheetSelect
                label="Origen / Fabricación"
                placeholder="Todos los orígenes"
                options={originOptions}
                value={selectedOrigin}
                onChange={setSelectedOrigin}
              />
            </div>

            {/* Filter 5: Precio Máximo. Viaja como `precioMax` al endpoint. */}
            <div className={`filter-section-group ${openFilterSections.price ? 'is-open' : 'is-collapsed'}`}>
              <button className="filter-group-toggle" type="button" onClick={() => toggleFilterSection('price')} aria-expanded={openFilterSections.price}>
                <span className="filter-group-label"><Tag size={13} /> Rango de Precio</span><ChevronDown size={16} />
              </button>
              {openFilterSections.price && <div className="filter-price-box">
                <label className="filter-price-min">
                  <span>Desde</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={PRICE_CEILING}
                    step={1000}
                    placeholder="$0"
                    value={minPriceDraft}
                    onChange={(e) => setMinPriceDraft(e.target.value)}
                    onBlur={commitMinPrice}
                    onKeyDown={(e) => { if (e.key === 'Enter') commitMinPrice(); }}
                  />
                </label>
                <div className="filter-price-readout">
                  <span>Hasta</span>
                  <strong>{priceDraft >= PRICE_CEILING ? 'Sin tope' : formatCLP(priceDraft)}</strong>
                </div>
                <input
                  type="range"
                  className="filter-price-slider"
                  min={0}
                  max={PRICE_CEILING}
                  step={PRICE_STEP}
                  value={priceDraft}
                  aria-label="Precio máximo"
                  onChange={(e) => setPriceDraft(Number(e.target.value))}
                  onPointerUp={commitPriceDraft}
                  onKeyUp={commitPriceDraft}
                  onBlur={commitPriceDraft}
                />
                <div className="filter-price-scale">
                  <span>$0</span>
                  <span>{formatCLP(PRICE_CEILING)}+</span>
                </div>
                {scopedMinPrice != null && scopedMaxPrice != null && (
                  <small className="filter-search-select-help">
                    {priceRangeLead} hay repuestos entre {formatCLP(scopedMinPrice)} y {formatCLP(scopedMaxPrice)}
                  </small>
                )}
                <div className="filter-price-presets">
                  {visiblePricePresets.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`filter-price-chip ${maxPrice === preset ? 'active' : ''}`}
                      onClick={() => applyPricePreset(preset)}
                    >
                      {formatCLP(preset)}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`filter-price-chip ${maxPrice >= PRICE_CEILING ? 'active' : ''}`}
                    onClick={() => applyPricePreset(PRICE_CEILING)}
                  >
                    Sin tope
                  </button>
                </div>
              </div>}
            </div>

            {/* Tienda y Comuna, al final como en la app: desplegables con buscador sobre
                todas las tiendas y comunas del catálogo, para que el panel no crezca. */}
            {!lockedStoreId && <FilterSearchSelect
              label="Tienda"
              icon={<Store size={13} />}
              allLabel="Todas las tiendas"
              options={visibleStoreOptions}
              value={selectedStoreId}
              onChange={setSelectedStoreId}
              searchPlaceholder="Buscar tienda"
              helper={visibleStoreOptions.length
                ? `${visibleStoreOptions.length} ${visibleStoreOptions.length === 1 ? 'tienda' : 'tiendas'} con repuestos ${scopedFilters ? 'para tu vehículo' : 'publicados'}`
                : ''}
            />}
            {/* Dentro de una tienda la comuna es una sola: el filtro no aplica. */}
            {!lockedStoreId && <FilterSearchSelect
              label="Comuna"
              icon={<MapPin size={13} />}
              allLabel="Todas las comunas"
              options={visibleComunaOptions}
              value={selectedComunaId}
              onChange={setSelectedComunaId}
              searchPlaceholder="Buscar comuna"
              helper={visibleComunaOptions.length
                ? `${visibleComunaOptions.length} ${visibleComunaOptions.length === 1 ? 'comuna' : 'comunas'} con tiendas${scopedFilters ? ' que tienen repuestos para tu vehículo' : ''}`
                : ''}
            />}

            {/* Clear All Filters Button */}
            <button className="btn-clear-all-filters-wide" onClick={handleApplyFilters}>
              <Search size={18} />
              <span>Aplicar Filtros y Ver Resultados</span>
            </button>
            <p className="filter-security-note"><ShieldCheck size={14} /> Tus preferencias están seguras con nosotros.</p>
          </aside>

          {/* Parts Cards Column (Right Grid) */}
          <main className="catalog-parts-main">
            {!hasActiveContext ? (
              <div className="catalog-pick-hint">
                <LayoutGrid size={28} aria-hidden="true" />
                <h2>Elige una categoría para ver repuestos</h2>
                <p>También puedes ingresar tu patente o buscar por nombre.</p>
              </div>
            ) : productsLoading ? (
              <div className="parts-cards-grid-catalog" aria-busy="true">
                {Array.from({ length: 8 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : productsError ? (
              <div className="directory-empty-state">
                <AlertCircle size={56} className="empty-icon-gray" />
                <h3>No se pudo cargar el catálogo</h3>
                <p>{productsError}</p>
              </div>
            ) : displayedProducts.length > 0 ? (
              <>
                <div className="parts-cards-grid-catalog">
                  {displayedProducts.map((prod) => (
                    <MarketplaceProductCard
                      key={prod.id}
                      product={prod}
                      onView={onQuickView}
                      isFavorite={isFavorite(prod.id)}
                      onToggleFavorite={isLoggedIn ? toggleFavorite : undefined}
                    />
                  ))}
                </div>

                {isResultSetTruncated && (
                  <div className="catalog-refine-notice">
                    <Info size={16} />
                    <span>
                      Tu búsqueda tiene <strong>{CATEGORY_COUNT_FORMATTER.format(totalProducts)}</strong> resultados
                      y se pueden recorrer los primeros {CATEGORY_COUNT_FORMATTER.format(MAX_PAGINATED_RESULTS)}.
                      Afina con la categoría, tu patente o el nombre del repuesto para llegar al que buscas.
                    </span>
                  </div>
                )}

                <PaginationBar
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={handlePageChange}
                  rangeStart={startIndex}
                  rangeEnd={endIndex}
                  totalItems={totalProducts}
                  itemLabel="repuestos"
                  itemsPerPage={itemsPerPage}
                  onItemsPerPageChange={setItemsPerPage}
                  pageHref={pageHref}
                />
              </>
            ) : (
              /* Empty Filter State */
              <div className="directory-empty-state">
                {embedded ? <Wrench size={56} className="empty-icon-gray" /> : <span className="hc-sello vm-vacio-sello"><RepuestinAvatar size={84} /></span>}
                <h3>{partAssistant.canAsk ? 'No encontramos piezas' : 'No se encontraron repuestos con los filtros seleccionados'}</h3>
                <p>{partAssistant.canAsk ? (lockedStoreId
                  ? `Puede que ${storeName || 'la tienda'} lo tenga y aún no lo haya publicado. Cuéntale a Repuestín qué necesitas y se lo pide directo.`
                  : 'Prueba ajustando los filtros o cuéntale a Repuestín qué necesitas: te ayuda a encontrarlo o a pedírselo a las casas de repuestos.') : 'Intenta ajustar la búsqueda por código OEM o seleccionar una categoría más amplia.'}</p>
                {partAssistant.canAsk && (
                  <div className="ra-empty-actions">
                    <button type="button" className="ra-btn ra-btn-primary" onClick={openAssistant}>
                      <RepuestinAvatar size={24} /> {lockedStoreId ? 'Pedírselo a la tienda' : 'Pedir ayuda a Repuestín'}
                    </button>
                    {!lockedStoreId && <button type="button" className="ra-btn ra-btn-outline" onClick={handleOpenNeed}>Encargar el repuesto</button>}
                  </div>
                )}
                <button className="btn-reset-filters-large" onClick={handleResetFilters}>
                  <RotateCcw size={16} />
                  <span>Limpiar Filtros y Ver Todos</span>
                </button>
              </div>
            )}

            {/* Aviso sutil: lo que no aparece puede estar en una casa de repuestos sin cargar o recién unida. */}
            {/* Como `MissingPartNotice` de la app: al final de los resultados por vehículo, Repuestín ayuda a encontrarlo. */}
            {activeVehicle && onlyCompatible && !lockedStoreId && partAssistant.canAsk && !productsLoading && !productsError && displayedProducts.length > 0 && (
              <div className="ra-missing-notice">
                <RepuestinAvatar size={28} />
                <div>
                  <span>¿No encontraste lo que buscas? Es posible que alguna casa de repuestos lo tenga y aún no lo haya cargado. Repuestín te ayuda a encontrarlo.</span>
                  <button type="button" className="ra-entry-link" onClick={openAssistant}>Hablar con Repuestín</button>
                </div>
              </div>
            )}
          </main>
        </div>}

        {showPageLinks && (catalogPage || !hasActiveContext) && <CatalogPageLinks page={catalogPage} />}
      </div>

      {needModalOpen && (
        <Suspense fallback={null}>
          <CreateAuctionModal
            isOpen
            initialPatente={activeVehicle?.patente && activeVehicle.patente !== 'MANUAL' ? activeVehicle.patente : ''}
            prefill={assistantInitial.repuesto ? orderPrefill(toAssistantContext(assistantInitial)) : null}
            onClose={() => setNeedModalOpen(false)}
            onSuccess={(created) => {
              setNeedModalOpen(false);
              if (created?.id) navigate(auctionDetailPath(created.id));
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
