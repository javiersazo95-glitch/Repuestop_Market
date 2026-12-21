import { useQuery } from '@tanstack/react-query';
import { adaptCompatibleOffersPage, adaptProduct } from '../../services/adapters';
import { getPublicProductsApi, getVehicleCatalogPartsApi } from '../../services/api';
import { promedioPrecios } from '../../utils/garage/precios-diagnostico';

/** El valor promedio en RepuesTop de una pieza para el auto del diagnóstico: null si nada tiene precio publicado. */
async function precioDe(p, d) {
  const buscar = async (filtro) => {
    if (d.vehiculoCatalogoId) return adaptCompatibleOffersPage(await getVehicleCatalogPartsApi(d.vehiculoCatalogoId, { ...filtro, anio: d.anio, size: 50 })).items;
    const r = await getPublicProductsApi({ ...filtro, compatibilidadMarca: d.marca, compatibilidadModelo: d.modelo, compatibilidadAnio: d.anio, size: 50 });
    return (r?.content || []).map(adaptProduct);
  };
  const ids = (p.subcategoriaIds || []).slice(0, 3);
  return promedioPrecios(await Promise.all(ids.length ? ids.map((subcategoriaId) => buscar({ subcategoriaId })) : [buscar({ texto: p.nombre })]));
}

/** El promedio de cada pieza de un diagnóstico, por su id; `undefined` mientras se calcula (celular y computador). Sin `d` espera. */
export function usePreciosDiagnostico(d) {
  return useQuery({
    queryKey: ['garage', 'diagnostico', d?.id, 'precios', (d?.items || []).map((p) => p.id).join()], staleTime: 300000, enabled: Boolean(d),
    queryFn: async () => Object.fromEntries(await Promise.all(d.items.map(async (p) => [p.id, await precioDe(p, d).catch(() => null)]))),
  }).data || {};
}
