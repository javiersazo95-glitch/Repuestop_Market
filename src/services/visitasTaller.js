import { fetchApi } from './api';

/** Contar es secundario: si falla, no se le muestra nada a quien visita. */
const contar = (ruta, body) => {
  fetchApi(ruta, { method: 'POST', body: JSON.stringify(body) })?.catch?.(() => {});
};

export const registrarVisitaTaller = (tallerId, servicioId) => {
  if (tallerId) contar(`/visitas-taller/${encodeURIComponent(tallerId)}`, servicioId ? { servicioId: Number(servicioId) } : {});
};

export const registrarBusquedaTaller = (comuna, texto) => contar('/visitas-taller/busqueda', { comuna, texto });

export const getVisitasTallerApi = () => fetchApi('/taller/visitas');
