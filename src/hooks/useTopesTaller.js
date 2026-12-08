import { useEffect, useState } from 'react';
import { getPlanTallerApi } from '../services/workshopApi';

/** Lo que permite el plan del taller. `null` mientras carga o si no llega: ahí manda solo el servidor. */
export function useTopesTaller() {
  const [datos, setDatos] = useState(null);
  useEffect(() => {
    let activo = true;
    getPlanTallerApi().then((d) => { if (activo) setDatos(d); }).catch(() => {});
    return () => { activo = false; };
  }, []);
  const topes = datos?.topes || null;
  // Hay a donde subir si otro plan en venta permite mas que el actual.
  const hayMayor = (campo) => Boolean(topes) && (datos?.planes || []).some((p) => p[campo] > topes[campo]);
  return { topes, hayMayor };
}
