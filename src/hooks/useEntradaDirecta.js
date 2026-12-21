import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { garagePath } from '../routes/paths';
import { elegirAutoEnUso } from './useAutosDelComprador';

const CLAVE = 'repuestop_auto_en_uso';

/** La dirección de «Mi Garage» desde un acceso rápido: con autos entra directo al auto en uso (como en la app). */
export const garageDirecto = (ruta) => `${ruta}${ruta.includes('?') ? '&' : '?'}directo=1`;

/**
 * Con `?directo=1` y autos, se entra una sola vez al auto en uso: el último que abrió, el de la estrella o el primero
 * (`autoDirecto` de la app). Sin autos se queda en el inicio del Garage, con «Agrega tu primer auto».
 */
export function useEntradaDirecta(autos, principalId, principalListo) {
  const [parametros] = useSearchParams();
  const ir = useNavigate();
  const { user } = useAuth();
  const hecho = useRef(false);
  const directo = parametros.get('directo') === '1';
  useEffect(() => {
    if (!directo || hecho.current || !Array.isArray(autos) || !principalListo) return;
    hecho.current = true;
    if (!autos.length) return;
    let recordado = null;
    try { recordado = Number(window.localStorage.getItem(`${CLAVE}:${user?.userId ?? user?.id}`)) || null; } catch { /* vale la estrella */ }
    const auto = elegirAutoEnUso(autos, recordado, principalId ?? null);
    if (auto) ir(garagePath(auto.id), { replace: true });
  }, [directo, autos, principalId, principalListo, ir, user?.userId, user?.id]);
  return directo && (!Array.isArray(autos) || autos.length > 0) && !hecho.current;
}
