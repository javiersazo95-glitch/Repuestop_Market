import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getPublishedFilterOptionsApi, getVehicleCascadeOptionsApi } from '../services/api';
import { qk } from '../services/queryKeys';
import { CATALOG_ADVANCED_PARAMS, catalogFilterFromParams } from '../routes/paths';

/** Con menos publicaciones no vale la pena separar el catalogo por marca de vehiculo. */
const MINIMO_PARA_MARCAS = 12;

/** «destacados» y «promocion» no tienen pestaña: se abren desde «Inicio». */
const SECCIONES = ['destacados', 'promocion', 'categorias', 'opiniones', 'informacion', 'politicas', 'preguntas'];

const PARAMETROS_CATALOGO = [
  'vista', 'promo', 'categoria', 'categoriaId', 'categoriaNombre', 'subcategoria', 'subcategoriaId', 'q', 'pagina', 'todos',
  ...Object.values(CATALOG_ADVANCED_PARAMS),
];

/** ¿La direccion pide ver el catalogo? Vale tambien para enlaces con filtros compartidos antes. */
function pideCatalogo(searchParams) {
  if (searchParams.get('vista')) return true;
  const { filter, query, showAll, page, advanced } = catalogFilterFromParams(searchParams);
  return Boolean(filter || query || showAll || page > 1
    || Object.entries(advanced || {}).some(([campo, valor]) => campo !== 'storeId' && valor));
}

/**
 * La pagina de una tienda tiene siete secciones: Inicio, Productos (todos sus repuestos, una marca o una categoria),
 * Categorias, Opiniones, Informacion, Politicas y Preguntas. La seccion vive en la direccion, para volver y compartir.
 */
export function useVistaTienda(storeId) {
  const [searchParams, setSearchParams] = useSearchParams();
  const proveedorId = storeId ? String(storeId) : undefined;

  // Misma clave que usa el catalogo: la consulta se comparte.
  const publicado = useQuery({
    queryKey: qk.publishedFilterOptions({ proveedorId }),
    queryFn: () => getPublishedFilterOptionsApi({ proveedorId }),
    enabled: Boolean(proveedorId),
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });
  const total = publicado.data?.total || 0;
  const vehiculos = useQuery({
    queryKey: ['tienda-marcas', proveedorId],
    queryFn: ({ signal }) => getVehicleCascadeOptionsApi({ proveedorId, signal }),
    enabled: Boolean(proveedorId) && total >= MINIMO_PARA_MARCAS,
    staleTime: 5 * 60 * 1000,
  });

  const porCantidad = (lista) => [...(lista || [])].sort((a, b) => b.productos - a.productos);
  const vista = searchParams.get('vista');
  // Las fotos viven en «Información»: los enlaces de antes a la galeria siguen llegando a ellas.
  const pedida = vista === 'galeria' ? 'informacion' : vista;
  const seccion = SECCIONES.includes(pedida) ? pedida : pideCatalogo(searchParams) ? 'productos' : 'inicio';
  const enCatalogo = seccion === 'productos';

  /** Cambia de vista: borra los filtros anteriores y deja solo los de la nueva. */
  const abrir = useCallback((vista, filtros = {}) => {
    setSearchParams((actual) => {
      const siguiente = new URLSearchParams(actual);
      PARAMETROS_CATALOGO.forEach((clave) => siguiente.delete(clave));
      if (vista) siguiente.set('vista', vista);
      Object.entries(filtros).forEach(([clave, valor]) => siguiente.set(clave, String(valor)));
      return siguiente;
    });
    const barra = document.getElementById('tienda-pestanas');
    if (barra && barra.getBoundingClientRect().top < 0) barra.scrollIntoView();
  }, [setSearchParams]);

  return {
    listo: !publicado.isLoading,
    total,
    seccion,
    enCatalogo,
    mostrarCatalogo: enCatalogo && !publicado.isLoading,
    promocionId: searchParams.get('promo') || '',
    // Cambiar de pestaña vuelve a montar el catalogo con los filtros nuevos.
    montaje: searchParams.get('vista') || 'catalogo',
    marcaElegida: searchParams.get(CATALOG_ADVANCED_PARAMS.vehicleBrandId) || '',
    // En la pestaña de una marca no se aplica el vehiculo buscado antes por patente.
    enPestanaDeMarca: Boolean(searchParams.get('vista')?.startsWith('marca-')),
    marcas: porCantidad(vehiculos.data?.marcas),
    categorias: porCantidad(publicado.data?.categorias),
    abrir,
    // Sin id, todas las promociones.
    abrirPromocion: (id) => abrir('promocion', id ? { promo: id } : {}),
    abrirTodos: () => abrir('todos', { todos: 1 }),
    abrirPorPrecio: () => abrir('precios', { todos: 1, [CATALOG_ADVANCED_PARAMS.sort]: 'precio-asc' }),
    abrirMarca: (marca) => abrir(`marca-${marca.id}`, {
      todos: 1,
      [CATALOG_ADVANCED_PARAMS.vehicleBrandId]: marca.id,
      [CATALOG_ADVANCED_PARAMS.vehicleBrandName]: marca.nombre,
    }),
    abrirCategoria: (categoria) => abrir(`categoria-${categoria.id}`, {
      categoria: categoria.nombre, categoriaId: categoria.id, categoriaNombre: categoria.nombre,
    }),
  };
}
