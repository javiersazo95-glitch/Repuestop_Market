import { useEffect, useSyncExternalStore } from 'react';

/**
 * Avisos que hay que resolver antes de seguir (términos, contrato de adhesión, declaración de IVA). Mientras uno está
 * abierto, el aviso de Repuestín para la tienda espera: antes se abría encima y tapaba el obligatorio. Igual que la app
 * (`utils/aviso-obligatorio.ts`).
 */
const abiertos = new Set();
const oyentes = new Set();

export function marcarAvisoObligatorio(id, abierto) {
  const antes = abiertos.size;
  if (abierto) abiertos.add(id);
  else abiertos.delete(id);
  if (abiertos.size !== antes) oyentes.forEach((avisar) => avisar());
}

export const hayAvisoObligatorio = () => abiertos.size > 0;

/** El aviso `id` queda registrado mientras `abierto` sea true y el componente siga montado. */
export function useRegistrarAvisoObligatorio(id, abierto) {
  useEffect(() => {
    marcarAvisoObligatorio(id, abierto);
    return () => marcarAvisoObligatorio(id, false);
  }, [id, abierto]);
}

export function useHayAvisoObligatorio() {
  return useSyncExternalStore(
    (avisar) => {
      oyentes.add(avisar);
      return () => oyentes.delete(avisar);
    },
    hayAvisoObligatorio,
    hayAvisoObligatorio,
  );
}
