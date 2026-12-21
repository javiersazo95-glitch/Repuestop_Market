import { useEffect, useMemo, useState } from 'react';
import { fetchTalleres } from '../services/talleresStorage';
import { useUserLocation } from './useUserLocation';
import { itemsDeCompra, sugerirTalleres } from '../utils/talleresSugeridos';

/** Talleres para instalar una compra, como en la app. `null` mientras se cargan. Mirar una compra no pide la ubicación. */
export function useTalleresSugeridos(pedido, { usuarioId = null, activo = true } = {}) {
  const { coords } = useUserLocation();
  const [talleres, setTalleres] = useState(null);

  useEffect(() => {
    if (!activo) return undefined;
    const control = new AbortController();
    fetchTalleres({ signal: control.signal })
      .then(({ talleres: lista }) => setTalleres(lista || []))
      .catch((error) => { if (error?.name !== 'AbortError') setTalleres([]); });
    return () => control.abort();
  }, [activo]);

  return useMemo(() => {
    if (talleres === null) return null;
    return sugerirTalleres(talleres, {
      items: itemsDeCompra(pedido),
      comuna: pedido?.compradorComuna || pedido?.comuna,
      region: pedido?.compradorRegion || pedido?.region,
      coords,
      usuarioId,
    });
  }, [talleres, pedido, coords, usuarioId]);
}
