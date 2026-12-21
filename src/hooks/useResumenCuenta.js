import { useQuery } from '@tanstack/react-query';
import { getAppointmentsSummaryApi, getNotificationsApi, getSellerBalanceApi, getSellerInventorySummaryApi, getSellerProductQuestionsApi } from '../services/api';
import { getCommentedFaults, getOpenFaults } from '../services/faultApi';
import { getMyAuctionRequests } from '../services/auctionApi';
import { fetchMyAppointments } from '../services/talleresStorage';
import { qk } from '../services/queryKeys';
import { POCAS_UNIDADES } from '../utils/consejosPerfil';
import { isAppointmentCurrent } from '../utils/appointmentHistory';

const lista = (valor) => (Array.isArray(valor) ? valor : Array.isArray(valor?.content) ? valor.content : []);
const fechaCorta = (cita) => {
  const dia = new Date(`${cita.date}T12:00:00`);
  return `${Number.isNaN(dia.getTime()) ? cita.date : dia.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })} · ${cita.time}`;
};

/**
 * Lo que el Resumen necesita y el panel no tiene cargado. Cada consulta va por su lado: si una falla, lo demás se muestra
 * igual y su cifra queda en «—».
 */
export function useResumenCuenta({ perfil, sellerId, userId, activo }) {
  const tienda = activo && perfil === 'seller';
  const taller = activo && perfil === 'workshop';
  const compra = activo && perfil !== 'seller';
  const pedir = (clave, queryFn, enabled) => ({ queryKey: ['resumen-cuenta', userId, clave], queryFn, enabled: Boolean(enabled && userId), staleTime: 60 * 1000 });

  const saldo = useQuery(pedir('saldo', () => getSellerBalanceApi(sellerId), tienda && sellerId)).data;
  const inventario = useQuery(pedir('inventario', () => getSellerInventorySummaryApi(sellerId, { umbralBajoStock: POCAS_UNIDADES }), tienda && sellerId)).data;
  const preguntas = useQuery({ queryKey: qk.sellerProductQuestions(sellerId), queryFn: ({ signal }) => getSellerProductQuestionsApi(sellerId, { signal }), enabled: Boolean(tienda && sellerId), staleTime: 60 * 1000 }).data;
  const encargos = useQuery(pedir('encargos', getMyAuctionRequests, compra)).data;
  const citas = useQuery(pedir('citas', () => fetchMyAppointments(), activo && perfil === 'buyer')).data;
  const agenda = useQuery(pedir('agenda', () => getAppointmentsSummaryApi(), taller)).data?.taller;
  const comentadas = useQuery(pedir('diagnosticos', getCommentedFaults, taller)).data;
  const abiertas = useQuery(pedir('fallas', getOpenFaults, taller)).data;
  const avisos = useQuery(pedir('avisos', () => getNotificationsApi(userId), taller)).data;

  const ahora = new Date();
  return {
    saldo,
    inventario,
    preguntasSinResponder: lista(preguntas).filter((p) => !(p.respuesta || p.answer || p.sellerResponse)).length,
    encargos: lista(encargos),
    citas: lista(citas)
      // Vigente por hora, no solo por fecha: una cita de la mañana ya no es «la próxima» en la tarde (misma regla que la app).
      .filter((c) => isAppointmentCurrent(c, ahora) && String(c.customerUserId || '') === String(userId))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .map((c) => ({ ...c, cuando: fechaCorta(c) })),
    agenda,
    diagnosticos: comentadas && lista(comentadas).length,
    fallasAbiertas: abiertas && lista(abiertas).length,
    respuestas: lista(avisos).filter((a) => a.tipo === 'FALLA_RESPUESTA_COMPRADOR' && !(a.leida ?? a.leido ?? a.read)).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
  };
}
