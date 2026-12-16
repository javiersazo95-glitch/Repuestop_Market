import { useCallback, useSyncExternalStore } from 'react';

/** Si la ventana mide al menos `px` de ancho; cambia solo al cruzar ese ancho. */
export function useAnchoMinimo(px) {
  const consulta = `(min-width: ${px}px)`;
  const suscribir = useCallback((avisar) => {
    const media = window.matchMedia(consulta);
    media.addEventListener('change', avisar);
    return () => media.removeEventListener('change', avisar);
  }, [consulta]);
  return useSyncExternalStore(suscribir, () => window.matchMedia(consulta).matches);
}
