import { lazy } from 'react';
import { ROUTES } from '../../../routes/paths';

/** Las vistas del Garage en el celular, por su función (`ficha`, `documentos`…) o su ruta, si no son de un auto propio. */
export const VISTAS_GARAGE = {
  ficha: lazy(() => import('./Ficha')),
  inspeccion: lazy(() => import('./Inspeccion')),
  mantencion: lazy(() => import('./Mantencion')),
  agendamientos: lazy(() => import('./Agendamientos')),
  falla: lazy(() => import('./FallasYEncargos').then((m) => ({ default: m.Fallas }))),
  encargar: lazy(() => import('./FallasYEncargos').then((m) => ({ default: m.Encargos }))),
  documentos: lazy(() => import('./Documentos')),
  historial: lazy(() => import('./Historial')),
  compras: lazy(() => import('./Compras')),
  llave: lazy(() => import('./Llave')),
  vender: lazy(() => import('./Vender')),
  repuestin: lazy(() => import('./Repuestin')),
  bienvenida: lazy(() => import('./Bienvenida')),
  viaje: lazy(() => import('./Viaje')),
  [ROUTES.garageConsult]: lazy(() => import('./Consultar')),
  [ROUTES.garageTips]: lazy(() => import('./Consejos')),
  [ROUTES.garageReceive]: lazy(() => import('./Recibir')),
  [ROUTES.garageReports]: lazy(() => import('./Informes')),
  [ROUTES.garageDiagnosis]: lazy(() => import('./Diagnostico')),
  [ROUTES.garageShared]: lazy(() => import('./Compartido')),
};
