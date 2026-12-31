import { useMemo } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getSellerCertificadoCumplimientoApi, getSellerVerificationStatusApi } from '../services/api';
import { loadAssistantVisibility } from '../services/assistantApi';
import { isCompleteBankAccount } from '../components/SellerWithdrawalsPanel';
import { usePermisosTienda } from './usePermisosTienda';
import { estadoFunciones } from '../utils/configuracionTienda';

/**
 * El estado de cada función de «Configuración». Lo que el panel ya cargó llega por props; aquí se consulta la
 * verificación, el certificado del SII y los pasos con Repuestín, que se vuelven a leer al salir de su función.
 */
export function useConfiguracionTienda(sellerId, { activa, abierta, tienda, cuentaQuery, favoritos }) {
  const { permitido } = usePermisosTienda();
  // Con la función abierta se pregunta solo si aún no hay dato; al salir de ella se vuelve a preguntar.
  const consultar = (funcion) => (consulta) => activa && (abierta !== funcion || consulta.state.data === undefined);
  const { data: verificacion } = useQuery({
    queryKey: ['configuracion-tienda', sellerId, 'verificacion'],
    queryFn: ({ signal }) => getSellerVerificationStatusApi(sellerId, { signal }),
    enabled: consultar('tienda_documentos'),
    staleTime: 0,
  });
  const { data: certificado } = useQuery({
    queryKey: ['configuracion-tienda', sellerId, 'certificado'],
    queryFn: ({ signal }) => getSellerCertificadoCumplimientoApi(sellerId, { signal }),
    enabled: consultar('tienda_documentos'),
    staleTime: 0,
  });
  // Dos de sus pasos son las marcas y los envíos: al cambiarlos hay que volver a preguntar.
  const { data: visibilidad } = useQuery({
    queryKey: ['configuracion-tienda', sellerId, 'asistente', tienda?.shippingMethods, tienda?.marcasEspecialistas?.length],
    queryFn: () => loadAssistantVisibility(sellerId),
    enabled: (consulta) => Boolean(tienda) && consultar('tienda_asistente')(consulta),
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

  const cuenta = cuentaQuery.data;
  const cuentaLeida = cuentaQuery.isSuccess;
  return useMemo(() => estadoFunciones({
    tienda, cuenta, cuentaLeida, cuentaCompleta: isCompleteBankAccount(cuenta), verificacion, certificado, visibilidad, favoritos, permitido,
  }), [tienda, cuenta, cuentaLeida, verificacion, certificado, visibilidad, favoritos, permitido]);
}
