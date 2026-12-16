import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useBuyerBlocked } from './useBuyerBlocked';
import { useCuentaConPlan } from './useCuentaConPlan';
import { usePlanesPublicos } from './usePlanesPublicos';
import { useSellerBlocked } from './useSellerBlocked';

// Sin el prefijo `repuestop_` para que cerrar la sesión no la borre (`sessionCleanup`).
const VISTO = 'repuestopPopupPlanesVisto';
const CADA = 24 * 60 * 60 * 1000;
const ESPERA = 3000;
const REINTENTO = 1500;
// Después de otro diálogo se da un respiro, para no mostrar dos seguidos.
const RESPIRO = 5000;

const vistoHacePoco = () => {
  try {
    const hace = Date.now() - Number(localStorage.getItem(VISTO));
    return hace >= 0 && hace < CADA;
  } catch { return false; }
};

// El de ingreso solo lleva `modal-backdrop`; el aviso de cookies no bloquea la página y no cuenta.
const OTRO_DIALOGO = '[aria-modal="true"], .modal-backdrop, .app-invite.is-open, .ra-sheet, .mobile-nav-active';

/** Hay otro diálogo a la vista, o la persona está escribiendo su patente: no es el momento. */
const ocupado = () => document.hidden
  || Boolean(document.querySelector(OTRO_DIALOGO))
  || Boolean(document.activeElement?.matches('input, textarea, select'));

/**
 * Cuándo invita Repuestín a ver los planes: una vez cada 24 horas, a los 3 segundos de entrar. A una tienda o un taller
 * solo si puede subir a un plan mayor; a una cuenta suspendida, nunca.
 */
export function usePopupPlanes() {
  const [pendiente] = useState(() => !vistoHacePoco());
  const [abierto, setAbierto] = useState(false);
  const { isLoggedIn, role } = useAuth();
  const cuenta = useCuentaConPlan();
  const { isBlocked: tiendaBloqueada } = useSellerBlocked();
  const { isBlocked: compradorBloqueado } = useBuyerBlocked();
  const { planes } = usePlanesPublicos(cuenta?.clave === 'talleres' ? 'TALLER' : 'TIENDA', { activa: pendiente });

  const actual = planes.find((p) => p.codigo === cuenta?.plan);
  const puedeSubir = Boolean(cuenta?.puedeCambiar && actual)
    && planes.some((p) => p.disponible && p.mensualidad > actual.mensualidad);
  const yaProvee = isLoggedIn && ['SELLER', 'WORKSHOP'].includes(String(role || '').toUpperCase());
  const corresponde = pendiente && !tiendaBloqueada && !compradorBloqueado && (yaProvee ? puedeSubir : true);

  useEffect(() => {
    if (!corresponde) return undefined;
    let reloj;
    let huboOtro = false;
    const intentar = () => {
      if (ocupado()) { huboOtro = true; reloj = setTimeout(intentar, REINTENTO); return; }
      if (huboOtro) { huboOtro = false; reloj = setTimeout(intentar, RESPIRO); return; }
      try { localStorage.setItem(VISTO, String(Date.now())); } catch { /* sin almacenamiento: vuelve a aparecer */ }
      setAbierto(true);
    };
    reloj = setTimeout(intentar, ESPERA);
    return () => clearTimeout(reloj);
  }, [corresponde]);

  const cerrar = useCallback(() => setAbierto(false), []);
  return { abierto: abierto && corresponde, cerrar, cuenta };
}
