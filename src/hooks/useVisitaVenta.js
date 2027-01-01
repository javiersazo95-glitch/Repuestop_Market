import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { informeDeVenta } from '../services/ventasApi';
import { avisarGuardado } from '../utils/permisosTienda';
import useConsultaGarage from './useConsultaGarage';

/**
 * El Garage de un auto en venta. Cada lectura puede descontar una consulta del mes a una automotora: se pide solo al entrar a
 * mirarlo. Por eso no comparte clave con `ventas` (al ofertar o preguntar se refresca todo eso), no reintenta ni vuelve a leer
 * al recuperar la conexión, y lo ya abierto se conserva mientras siga en memoria.
 */
const consultaVisita = (ventaId, usuarioId) => ({
  queryKey: ['visita-venta', usuarioId, ventaId],
  queryFn: async () => {
    const visita = await informeDeVenta(ventaId);
    if (visita.ficha) avisarGuardado();
    return visita;
  },
  // Cerrado no se guarda: el dueño pudo aceptar la solicitud hace un minuto.
  staleTime: (consulta) => (consulta.state.data?.ficha ? Infinity : 0),
  retry: false,
  refetchOnReconnect: false,
  refetchOnWindowFocus: false,
});

const useUsuarioId = () => {
  const { user } = useAuth();
  return user?.userId ?? user?.id;
};

/**
 * `venta`: { data, isPending } del aviso, que dice si abrirlo descuenta. `porAvisar`: se le muestra cuántas consultas le quedan y
 * se abre con `abrir`; quien ya lo vio en el aviso llega con `state.avisado`.
 */
export function useVisitaVenta(ventaId, venta) {
  const cache = useQueryClient();
  const usuarioId = useUsuarioId();
  const { state } = useLocation();
  const { seCuentan, sabido } = useConsultaGarage();
  const [acepta, setAcepta] = useState(Boolean(state?.avisado));
  const opciones = consultaVisita(ventaId, usuarioId);
  const yaAbierto = Boolean(cache.getQueryData(opciones.queryKey)?.ficha);
  const pasa = acepta || yaAbierto || (sabido && (!seCuentan || (!venta.isPending && venta.data?.garageDescuenta === false)));
  const consulta = useQuery({ ...opciones, enabled: pasa });
  const visto = Boolean(consulta.data?.ficha);
  useEffect(() => { if (visto) cache.setQueryData(['ventas', 'aviso', ventaId], (v) => v && { ...v, garageDescuenta: false }); }, [visto, cache, ventaId]);
  return { ...consulta, porAvisar: !pasa && sabido && !venta.isPending, abrir: () => setAcepta(true) };
}

/** La misma lectura cuando la persona la pide con un botón: lo que ya abrió no se vuelve a pedir. */
export function useAbrirVisita() {
  const cache = useQueryClient();
  const usuarioId = useUsuarioId();
  return (ventaId) => cache.fetchQuery(consultaVisita(ventaId, usuarioId));
}
