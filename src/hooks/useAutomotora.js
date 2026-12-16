import { useQuery } from '@tanstack/react-query';
import { COMUNIDAD_ACTIVA } from '../config/comunidad';
import { useAuth } from '../context/AuthContext';
import { estadoDeAutomotora } from '../services/automotoraApi';

const SIN_PENDIENTES = { preguntas: 0, ofertas: 0, mensajes: 0, comoInteresado: 0 };

/**
 * La cuenta de automotora: si lo es, en qué estado va y lo que le falta atender. Lo que responde el servidor manda sobre lo
 * guardado al iniciar sesión (pudo aprobarse hace un minuto).
 */
export function useAutomotora() {
  const { user, role, isLoggedIn } = useAuth();
  const esAutomotora = Boolean(COMUNIDAD_ACTIVA && isLoggedIn && role === 'BUYER' && user?.dealerId);
  const { data } = useQuery({
    queryKey: ['automotora', 'estado', user?.dealerId],
    queryFn: estadoDeAutomotora,
    enabled: esAutomotora,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const estado = data?.estado || user?.dealerStatus || 'SIN_SOLICITUD';
  const pendientes = data?.pendientes || SIN_PENDIENTES;
  return {
    esAutomotora,
    estado,
    aprobada: esAutomotora && estado === 'APROBADO',
    nombre: data?.nombreFantasia || user?.dealerName || user?.userName || 'Mi automotora',
    logoUrl: data?.logoUrl || user?.userProfileUrl || null,
    pendientes,
    totalPendientes: pendientes.preguntas + pendientes.ofertas + pendientes.mensajes + pendientes.comoInteresado,
  };
}

/** Qué ve la automotora según cómo va su solicitud (mismos textos que la app). */
export const ESTADO_SOLICITUD = {
  SIN_SOLICITUD: { tono: 'ambar', titulo: 'Completa tu solicitud', detalle: 'Los datos de tu empresa y tres documentos. Al aprobarla, tus autos se publican como automotora verificada.', accion: 'Completar solicitud' },
  PENDIENTE: { tono: 'azul', titulo: 'Solicitud en revisión', detalle: 'Estamos revisando tus documentos. Te avisaremos por notificación y correo. Mientras tanto ya puedes armar tu flota.' },
  POR_CORREGIR: { tono: 'ambar', titulo: 'Corrige tu solicitud', detalle: 'Revisa lo que te pedimos y vuelve a enviarla.', accion: 'Corregir solicitud' },
  APROBADO: { tono: 'verde', titulo: 'Automotora verificada', detalle: 'Tus autos se publican con tu nombre y el sello de verificada.' },
  RECHAZADO: { tono: 'rojo', titulo: 'Solicitud rechazada', detalle: 'Puedes corregir los datos y enviarla otra vez.', accion: 'Revisar y reenviar' },
  SUSPENDIDO: { tono: 'rojo', titulo: 'Automotora suspendida', detalle: 'Tus avisos quedaron pausados. Escríbenos a soporte para revisarlo.' },
};
