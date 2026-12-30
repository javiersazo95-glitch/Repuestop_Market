import { useCallback, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { parseCatalogPagePath } from '../data/catalogPages';
import { CATALOG_ADVANCED_PARAMS, ROUTES, catalogFilterFromParams, catalogUrlFromParams } from './paths';

/** Parámetros del catálogo, leídos de `?categoria=...` o de una dirección fija de categoría o pieza. */
function readCatalogParams(pathname, search) {
  const params = new URLSearchParams(search);
  const fija = parseCatalogPagePath(pathname);
  if (fija?.page) {
    params.set('categoria', fija.page.categoria);
    if (fija.page.pieza) params.set('subcategoria', fija.page.pieza);
    if (fija.numero > 1) params.set('pagina', String(fija.numero));
  }
  return params;
}

/**
 * Filtros, busqueda y pagina del catalogo leidos de la URL, y `syncUrl` para que el catalogo
 * los empuje de vuelta. Asi, al abrir un repuesto y volver, el catalogo se arma igual que estaba.
 * Lo usan /repuestos, sus paginas fijas por categoria y pieza, y el inventario de cada tienda.
 */
export function useCatalogUrlState() {
  const { pathname, search, key } = useLocation();
  const navigate = useNavigate();
  const [, setSearchParams] = useSearchParams();
  // Solo el catalogo publico cambia de ruta segun el filtro: en una tienda y en Mi perfil los
  // filtros van siempre como parametros de la ruta en la que estan.
  const esCatalogo = pathname.replace(/\/+$/, '') === ROUTES.catalog || Boolean(parseCatalogPagePath(pathname));

  const parsed = useMemo(
    () => catalogFilterFromParams(readCatalogParams(pathname, search)),
    [pathname, search]
  );

  // El catálogo empuja sus filtros de vuelta a la URL. Se usa `replace` para no
  // llenar el historial con cada clic de filtro; el botón atrás sigue devolviendo
  // a la pantalla anterior.
  const syncUrl = useCallback((state) => {
    const current = readCatalogParams(pathname, search);
    const next = new URLSearchParams(current);
    const apply = (key, value) => {
      if (value) next.set(key, String(value));
      else next.delete(key);
    };

    // Cambiar de categoría dentro del catálogo invalida los ids que traía la URL
    // desde el menú del header: se descartan para no filtrar por la anterior.
    if ((state.category || null) !== (current.get('categoria') || null)) {
      next.delete('categoriaId');
      next.delete('categoriaNombre');
      next.delete('subcategoriaId');
    }
    if ((state.subcategory || null) !== (current.get('subcategoria') || null)) {
      next.delete('subcategoriaId');
    }

    apply('categoria', state.category);
    apply('subcategoria', state.subcategory);
    apply('q', state.query?.trim());
    apply('pagina', state.page > 1 ? state.page : null);
    apply('todos', state.showAll ? '1' : null);

    // Filtros avanzados: sin esto se perdian al abrir la ficha de un repuesto y volver.
    const advancedState = state.advanced || {};
    Object.entries(CATALOG_ADVANCED_PARAMS).forEach(([field, key]) => apply(key, advancedState[field]));

    // Escribir solo si algo cambió: cada escritura da una `key` nueva, `syncUrl` cambia con ella y el
    // catálogo la vuelve a llamar. Sin esta condición no termina nunca, y el navegador bloquea la
    // dirección tras unas 200 veces: se pierden la página elegida y el toque siguiente.
    if (!esCatalogo) {
      if (key === 'default' || next.toString() !== new URLSearchParams(search).toString()) setSearchParams(next, { replace: true });
      return;
    }
    const destino = catalogUrlFromParams(next);
    // `mismaVista`: al filtrar cambia la ruta (`/repuestos/categoria/frenos` <-> `/repuestos?...`)
    // pero no la pantalla, asi que ScrollToTop no debe subirla.
    // La entrada directa llega con la clave `default`, igual para todas las paginas: se reemplaza
    // siempre, o `useScrollMemory` devolveria aqui el scroll guardado en otra.
    if (key === 'default' || destino !== `${pathname}${search}`) navigate(destino, { replace: true, state: { mismaVista: true } });
  }, [esCatalogo, key, navigate, pathname, search, setSearchParams]);

  return { ...parsed, syncUrl };
}
