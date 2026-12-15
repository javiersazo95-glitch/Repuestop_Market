import { useEffect } from 'react';
import { fetchApi } from './api';

/** Una visita por tienda en cada sesión de la página: volver atrás o refrescar la vista no la repite. */
const visitadas = new Set();

/** El conteo es un extra: si falla, la página de la tienda funciona igual. */
const registrar = (tiendaId, busqueda) => {
  fetchApi(`/visitas-tienda/${tiendaId}`, { method: 'POST', body: JSON.stringify(busqueda ? { busqueda } : {}) })
    ?.catch?.(() => {});
};

export function useContarVisita(tiendaId) {
  useEffect(() => {
    if (!tiendaId || visitadas.has(String(tiendaId))) return;
    visitadas.add(String(tiendaId));
    registrar(tiendaId);
  }, [tiendaId]);
}

/** Lo que se busca dentro de la tienda, cuando dejan de escribir. Sin datos de quién busca. */
export function useContarBusqueda(tiendaId, texto) {
  useEffect(() => {
    const busqueda = String(texto || '').trim();
    if (!tiendaId || busqueda.length < 3) return undefined;
    const espera = setTimeout(() => registrar(tiendaId, busqueda), 2000);
    return () => clearTimeout(espera);
  }, [tiendaId, texto]);
}

export function getVisitasTiendaApi(sellerId) {
  return fetchApi(`/proveedores/${sellerId}/visitas`, { method: 'GET' });
}
