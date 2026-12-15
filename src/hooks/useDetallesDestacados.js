import { useCallback, useEffect, useState } from 'react';
import { getDestacadosTiendaApi, getSellerProductApi } from '../services/api';
import { adaptProduct } from '../services/adapters';

/**
 * Nombre, foto y precio de los destacados que se están eligiendo: { detalles, recordar }.
 * `detalles[id]` es el producto adaptado, o null si ya no se puede leer. Al cambiar `promociones` se releen los precios.
 */
export function useDetallesDestacados(sellerId, elegidos, promociones) {
  const [detalles, setDetalles] = useState({});
  const [precargado, setPrecargado] = useState(false);

  const recordar = useCallback((dto) => setDetalles((actual) => ({
    ...actual, [dto.id]: { ...adaptProduct(dto), activo: dto.activo !== false },
  })), []);

  // Los publicados llegan juntos; de a uno solo se piden los que la tienda pública no muestra (pausados o recién elegidos).
  useEffect(() => {
    if (!sellerId) return;
    getDestacadosTiendaApi(sellerId, { fresco: true }).then((lista) => (lista || []).forEach(recordar))
      .catch(() => undefined).finally(() => setPrecargado(true));
  }, [sellerId, recordar, promociones]);

  useEffect(() => {
    if (!precargado) return;
    elegidos.filter((id) => detalles[id] === undefined).forEach((id) => {
      getSellerProductApi(sellerId, id)
        .then(recordar)
        .catch(() => setDetalles((actual) => ({ ...actual, [id]: null })));
    });
    // Solo se piden los que todavia no estan.
  }, [sellerId, elegidos, precargado]); // eslint-disable-line react-hooks/exhaustive-deps

  return { detalles, recordar };
}
