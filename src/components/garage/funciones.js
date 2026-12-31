import { lazy } from 'react';

/**
 * Lo que un comprador puede hacer con sus autos sin el plan Garage, igual que el servidor: decidir quién los ve y entregarlos.
 * `ver`: la parte de la función (`?ver=`); dar acceso y crear un QR sí piden el plan.
 */
export const funcionSinPlan = (funcion, ver) => (funcion === 'llave' && !['acceso', 'qr'].includes(ver)) || (funcion === 'vender' && ver === 'entregar');

/** Lo que se abre en `/garage/:id/:funcion`. */
export const FUNCIONES = {
  bienvenida: { titulo: 'Bienvenida a tu Garage', Vista: lazy(() => import('./Bienvenida')) },
  inspeccion: { titulo: 'Inspeccionar mi auto', Vista: lazy(() => import('./Inspeccion')) },
  mantencion: { titulo: 'Piezas y mantenciones', Vista: lazy(() => import('./Mantencion')) },
  agendamientos: { titulo: 'Agendamientos', Vista: lazy(() => import('./Agendamientos')) },
  falla: { titulo: 'Fallas de mi auto', Vista: lazy(() => import('./FallasYEncargos').then((m) => ({ default: m.Fallas }))) },
  encargar: { titulo: 'Encargos', Vista: lazy(() => import('./FallasYEncargos').then((m) => ({ default: m.Encargos }))) },
  documentos: { titulo: 'Documentos del auto', Vista: lazy(() => import('./Documentos')) },
  historial: { titulo: 'Historial del auto', Vista: lazy(() => import('./Historial')) },
  llave: { titulo: 'Llave digital', Vista: lazy(() => import('./Llave')) },
  vender: { titulo: 'Vender o entregar', Vista: lazy(() => import('./Vender')) },
  repuestin: { titulo: 'Repuestín, tu mecánico', Vista: lazy(() => import('./Repuestin')) },
  compras: { titulo: 'Compras para este auto', Vista: lazy(() => import('./Compras')) },
  viaje: { titulo: 'Planificador de viaje', Vista: lazy(() => import('./AvisoViaje')) },
};
