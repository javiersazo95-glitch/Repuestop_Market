import { useEffect, useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { listarVentas } from '../../services/ventasApi';
import { FILTRO_VACIO, parametrosDeFiltro } from '../../utils/ventas';

/** El listado de autos a la venta: lo que se busca, el orden, los filtros y las páginas. */
export default function useVitrina(busquedaInicial = '') {
  const [busqueda, setBusqueda] = useState(busquedaInicial);
  const [q, setQ] = useState(busqueda);
  const [orden, setOrden] = useState('recientes');
  const [filtro, setFiltro] = useState(FILTRO_VACIO);
  useEffect(() => { const espera = setTimeout(() => setQ(busqueda.trim()), 350); return () => clearTimeout(espera); }, [busqueda]);

  const cambiar = (cambio) => setFiltro((actual) => {
    const nuevo = { ...actual, ...cambio };
    // Otra región deja sin sentido las comunas; otra marca, el modelo; otro vendedor, las automotoras.
    if ('regionId' in cambio) nuevo.comunaIds = [];
    if ('marca' in cambio) nuevo.modelo = '';
    if (nuevo.vendedor !== 'AUTOMOTORA') nuevo.automotoras = [];
    return nuevo;
  });
  const consulta = parametrosDeFiltro(filtro);
  const lista = useInfiniteQuery({
    queryKey: ['ventas', 'lista', filtro.vendedor, q, orden, consulta], initialPageParam: 0, placeholderData: (antes) => antes,
    queryFn: ({ pageParam }) => listarVentas({ tipo: filtro.vendedor, q, orden, pagina: pageParam, filtro: consulta }),
    getNextPageParam: (ultima, paginas) => (ultima.hayMas ? paginas.length : undefined),
  });
  const autos = [...new Map((lista.data?.pages || []).flatMap((p) => p.items).map((v) => [v.id, v])).values()];
  return { busqueda, setBusqueda, q, orden, setOrden, filtro, setFiltro, cambiar, lista, autos };
}
