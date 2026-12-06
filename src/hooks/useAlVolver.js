import { useEffect } from 'react';

/**
 * Llama a `alVolver` cuando la persona regresa a esta pestaña. Sirve para lo que se resuelve fuera:
 * Flow no vuelve a RepuesTop tras pagar una mensualidad, asi que se paga en otra pestaña.
 */
export function useAlVolver(activo, alVolver) {
  useEffect(() => {
    if (!activo) return undefined;
    const revisar = () => { if (document.visibilityState === 'visible') alVolver(); };
    window.addEventListener('focus', revisar);
    document.addEventListener('visibilitychange', revisar);
    return () => {
      window.removeEventListener('focus', revisar);
      document.removeEventListener('visibilitychange', revisar);
    };
  }, [activo, alVolver]);
}
