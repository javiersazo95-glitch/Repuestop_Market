import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPersonalizacionTiendaApi, getPromocionesPropiasApi } from '../services/api';
import { usePermisosTienda } from './usePermisosTienda';
import { avanceTienda, borradorDe, estadoSecciones, FALTANTES, ultimaSeccion } from '../utils/estudioTienda';

// El cierre de sesión barre las claves `repuestop_` (`sessionCleanup`): cerrada vuelve al entrar de nuevo, «nunca» no.
const CERRADA = 'repuestop_invitacion_tienda_cerrada';
const NUNCA = 'repuestopInvitacionTiendaNunca:';

const leer = (clave) => {
  try { return localStorage.getItem(clave) === '1'; } catch { return false; }
};
const anotar = (clave) => {
  try { localStorage.setItem(clave, '1'); } catch { /* sin almacenamiento: vuelve a aparecer */ }
};

/**
 * Lo que le falta a la tienda en «Mi tienda: datos y diseño» y si corresponde invitarla a seguir. `activa` se apaga dentro del
 * editor: al salir de él se vuelve a consultar, y así se refleja lo que acaba de guardar.
 * Cerrar la invitación vale hasta el próximo inicio de sesión; «No mostrar más», para siempre en este navegador.
 */
export function useInvitacionTienda(sellerId, { activa, logo, tienda }) {
  const { data } = useQuery({
    queryKey: ['tienda-avance', sellerId],
    queryFn: async () => {
      const [datos, panel] = await Promise.all([getPersonalizacionTiendaApi(sellerId), getPromocionesPropiasApi(sellerId)]);
      return { datos, promociones: panel.promociones || [] };
    },
    enabled: Boolean(activa && sellerId),
    staleTime: 0,
  });

  const { sabidos, permitido } = usePermisosTienda();
  const [, refrescar] = useState(0);
  const nunca = leer(NUNCA + sellerId);
  const cerrada = nunca || leer(CERRADA);

  const avance = useMemo(() => {
    if (!data || !sabidos) return null;
    const estados = estadoSecciones({ datos: data.datos, borrador: borradorDe(data.datos), promociones: data.promociones, logo, tienda, permitido });
    // Una promoción que ya terminó cuenta: la tienda sabe hacerlas y no hay nada «sin configurar».
    if (data.promociones.length > 0 && estados.promociones === 'falta') estados.promociones = 'listo';
    const faltan = Object.keys(FALTANTES).filter((id) => estados[id] === 'falta');
    if (!faltan.length) return null;
    const ultima = ultimaSeccion(sellerId);
    return { estados, faltan, quedoEn: faltan.includes(ultima), sigue: faltan.includes(ultima) ? ultima : faltan[0], porcentaje: avanceTienda(estados) };
    // `activa`: al volver del editor puede haber cambiado la última sección abierta.
  }, [data, logo, tienda, sellerId, activa, sabidos, permitido]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    avance,
    nunca,
    invitar: Boolean(avance) && !cerrada,
    cerrar: () => { anotar(CERRADA); refrescar((n) => n + 1); },
    noMostrarMas: () => { anotar(NUNCA + sellerId); refrescar((n) => n + 1); },
  };
}
