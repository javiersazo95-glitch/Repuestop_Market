import { useEffect, useMemo, useState } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { pickDefaultAgendaConfig, toIsoDate } from '../data/agendaConfig';
import { getAgendaConfigs } from '../services/agendaConfigsStorage';
import { getAppointmentsSummaryApi, getBuyerOrdersApi, getOwnHoursApi } from '../services/api';
import { getMyAuctionRequests } from '../services/auctionApi';
import { obtenerDocumentos, obtenerGarageVehiculo } from '../services/garageApi';
import { qk } from '../services/queryKeys';
import { APPOINTMENTS_UPDATED_EVENT, fetchMyAppointments } from '../services/talleresStorage';
import { eventosDeAutos, eventosDeCitas, eventosDeCompras, eventosDeEncargos } from '../utils/calendarioCuenta';
import { useAutomotora } from './useAutomotora';
import { useAutosDelComprador } from './useAutosDelComprador';

const lista = (datos) => datos?.content || (Array.isArray(datos) ? datos : []);
const MINUTO = 60_000;
export const HORAS_PROPIAS = 'horas-propias';

/** De quién es el calendario: 'comprador', 'taller' o null (la tienda y la automotora no piden ni reciben citas). */
export function usePerfilCalendario() {
  const { isLoggedIn, role } = useAuth();
  const { esAutomotora } = useAutomotora();
  if (!isLoggedIn || esAutomotora) return null;
  return role === 'WORKSHOP' ? 'taller' : role === 'BUYER' ? 'comprador' : null;
}

/** Los contadores de citas vigentes del icono; todos los iconos de la pantalla comparten la misma consulta. */
export function useConsultaResumenCitas(activo) {
  const { user } = useAuth();
  const yo = String(user?.userId ?? user?.id ?? '');
  const cache = useQueryClient();
  const consulta = useQuery({ queryKey: ['citas-resumen', yo], queryFn: ({ signal }) => getAppointmentsSummaryApi({ signal }), enabled: Boolean(activo && yo), staleTime: 30_000, refetchInterval: MINUTO, refetchOnWindowFocus: true, retry: false });
  useEffect(() => {
    if (!activo) return undefined;
    const alCambiar = () => cache.invalidateQueries({ queryKey: ['citas-resumen'] });
    window.addEventListener(APPOINTMENTS_UPDATED_EVENT, alCambiar);
    return () => window.removeEventListener(APPOINTMENTS_UPDATED_EVENT, alCambiar);
  }, [activo, cache]);
  return consulta;
}

export const useResumenCitas = (activo) => useConsultaResumenCitas(activo).data;

/** Sus compras y encargos como eventos del calendario. */
export function useComprasCalendario(activo, ahora) {
  const { user } = useAuth();
  const yo = user?.userId ?? user?.id;
  const compras = useQuery({ queryKey: qk.buyerOrders(yo), queryFn: async ({ signal }) => lista(await getBuyerOrdersApi(yo, { signal })), enabled: Boolean(activo && yo), staleTime: MINUTO });
  const encargos = useQuery({ queryKey: ['calendario', 'encargos', yo], queryFn: getMyAuctionRequests, enabled: Boolean(activo && yo), staleTime: MINUTO });
  const eventos = useMemo(() => [...eventosDeCompras(compras.data), ...eventosDeEncargos(lista(encargos.data), ahora)], [compras.data, encargos.data, ahora]);
  return {
    eventos,
    cargando: activo && (compras.isPending || encargos.isPending),
    fallas: [compras.isError && 'tus compras', encargos.isError && 'tus encargos'].filter(Boolean),
    reintentar: () => [compras, encargos].forEach((c) => c.isError && c.refetch()),
  };
}

/** Todo lo que el comprador ve en su calendario. Si una fuente falla, el resto se muestra y `fallas` dice cuál faltó. */
export function useCalendarioComprador() {
  const { user } = useAuth();
  const yo = String(user?.userId ?? user?.id ?? '');
  const cache = useQueryClient();
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), MINUTO);
    const alCambiar = () => cache.invalidateQueries({ queryKey: ['citas-taller'] });
    window.addEventListener(APPOINTMENTS_UPDATED_EVENT, alCambiar);
    return () => { clearInterval(reloj); window.removeEventListener(APPOINTMENTS_UPDATED_EVENT, alCambiar); };
  }, [cache]);
  // Misma consulta y misma clave que `useCitasTaller`: `/agendamientos/mias` trae las de los dos roles.
  const mias = useQuery({ queryKey: ['citas-taller', yo], queryFn: ({ signal }) => fetchMyAppointments({ signal }), enabled: Boolean(yo), staleTime: 15_000, refetchInterval: MINUTO });
  const citas = useMemo(() => (mias.data || []).filter((c) => String(c.customerUserId || '') === yo), [mias.data, yo]);
  const compras = useComprasCalendario(true, ahora);
  const { autos, listo: autosListos } = useAutosDelComprador();
  const documentos = useQueries({ queries: autos.map((a) => ({ queryKey: ['garage', 'auto', a.id, 'documentos'], queryFn: () => obtenerDocumentos(a.id), staleTime: 5 * MINUTO })) });
  const detalles = useQueries({ queries: autos.map((a) => ({ queryKey: ['garage', 'auto', a.id], queryFn: () => obtenerGarageVehiculo(a.id), staleTime: 5 * MINUTO })) });
  const hoy = toIsoDate(ahora);
  const deAutos = eventosDeAutos(autos.map((auto, i) => ({ auto, documentos: documentos[i]?.data || [], mantenciones: detalles[i]?.data?.mantenciones || [] })), hoy);
  const garageFallo = [...documentos, ...detalles].some((c) => c.isError);
  return {
    hoy, citas, yo,
    eventos: [...eventosDeCitas(citas, ahora), ...compras.eventos, ...deAutos],
    cargando: mias.isPending || compras.cargando || !autosListos || [...documentos, ...detalles].some((c) => c.isPending),
    fallas: [mias.isError && 'tus citas', ...compras.fallas, garageFallo && 'los datos de tu Garage'].filter(Boolean),
    reintentar: () => { [mias, ...documentos, ...detalles].forEach((c) => c.isError && c.refetch()); compras.reintentar(); },
  };
}

const ultimoDia = (mes) => { const [a, m] = mes.split('-').map(Number); return toIsoDate(new Date(a, m, 0)); };

/**
 * El horario del taller y lo que anotó o bloqueó en el mes ('AAAA-MM'). `disponible` es falso si el servidor todavía no tiene
 * esta función: el calendario se ve igual, sin las opciones de anotar y bloquear.
 */
export function useAgendaTaller(mes) {
  const { user } = useAuth();
  const yo = String(user?.userId ?? user?.id ?? '');
  const horario = useQuery({ queryKey: ['agenda-principal', yo], queryFn: async ({ signal }) => pickDefaultAgendaConfig(await getAgendaConfigs({ signal })) || null, enabled: Boolean(yo), staleTime: MINUTO });
  const propias = useQuery({
    queryKey: [HORAS_PROPIAS, yo, mes], enabled: Boolean(yo), staleTime: 15_000, refetchInterval: MINUTO,
    queryFn: async ({ signal }) => {
      try { return { ...await getOwnHoursApi(`${mes}-01`, ultimoDia(mes), { signal }), disponible: true }; } catch (e) {
        if (e?.status === 404 || e?.status === 405) return { horas: [], feriados: [], disponible: false };
        throw e;
      }
    },
  });
  const config = useMemo(() => (horario.data ? { ...horario.data, feriados: propias.data?.feriados || [] } : null), [horario.data, propias.data]);
  return {
    config, horas: propias.data?.horas || [], disponible: propias.data?.disponible === true,
    cargando: horario.isPending || propias.isPending,
    fallas: [horario.isError && 'tu horario', propias.isError && 'las horas que anotaste'].filter(Boolean),
    reintentar: () => [horario, propias].forEach((c) => c.isError && c.refetch()),
  };
}
