import { apiRequest } from './appApi';

/** Informe de otro auto (backend `/v1/garage/informes`). La app usa las mismas rutas. */
export type TonoInforme = 'ALERTA' | 'OK' | 'SIN_DATO';

/** Un dato del informe, ya redactado por el servidor. */
export type FilaInforme = { seccion: string; tono: TonoInforme; titulo: string; detalle: string | null; items: string[]; consultadoAt: string | null };

export type SaldoInformes = {
  disponible: boolean;
  delPlan: number;
  usadosDelPlan: number;
  comprados: number;
  precio: number;
  precioPack: number;
};

export type PreviaInforme = {
  titulo: string;
  imagenUrl: string | null;
  patente: string | null;
  recall: FilaInforme | null;
  incluye: string[];
  saldo: SaldoInformes;
  /** El informe de este auto que se abre sin descontar: el de este mes o el de los últimos 7 días. */
  yaTengo: number | null;
  /** Cuándo lo pidió. Ausente en un servidor antiguo. */
  yaTengoAt?: string | null;
  /** Ya pasaron sus 7 días: puede pedir otro, que sí descuenta. */
  puedeNuevo?: boolean;
  /** Si el dueño deja ver el estado y el valor; si no, esa parte no va y se avisa antes de pagar. */
  estadoCompartido: boolean;
};

export type InformeOtro = {
  id: number;
  titulo: string;
  imagenUrl: string | null;
  /** null si se pidió desde un aviso: la patente no se muestra. */
  patente: string | null;
  ventaId: number | null;
  origen: 'PLAN' | 'COMPRA';
  estado: 'GENERANDO' | 'LISTO' | 'FALLIDO';
  pedidoAt: string;
  listoAt: string | null;
  alertas: number | null;
  /** Días que tienen los datos. */
  dias: number;
  simulado: boolean;
  /** Solo en el detalle. */
  filas: FilaInforme[];
  /** Solo en el detalle: si esta persona puede ver hoy el estado y el valor del auto. */
  estadoCompartido: boolean;
  /** Solo en el detalle: verlos usaría una de las consultas a Garage de su plan. */
  estadoDescuenta?: boolean;
};

/** De qué auto: el de un aviso (sin conocer su patente) o una patente escrita. */
export type AutoDelInforme = { ventaId: number } | { patente: string };

const BASE = 'v1/garage/informes';

async function pedir<T>(ruta: string, respaldo: string, init?: RequestInit): Promise<T> {
  const respuesta = await apiRequest(`${BASE}${ruta}`, init, { suppressFriendlyError: true });
  const cuerpo = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new Error(cuerpo?.message ? String(cuerpo.message) : respaldo);
  return cuerpo as T;
}

const consulta = (auto: AutoDelInforme) => ('ventaId' in auto ? `ventaId=${auto.ventaId}` : `patente=${encodeURIComponent(auto.patente)}`);

export const verPreviaInforme = (auto: AutoDelInforme) => pedir<PreviaInforme>(`/previa?${consulta(auto)}`, 'No pudimos revisar ese auto.');

export const saldoInformes = () => pedir<SaldoInformes>('/saldo', 'No pudimos ver tus informes.');

/** `nuevo`: quiere datos de hoy de un auto que ya revisó, y ese sí descuenta. */
export const pedirInforme = (auto: AutoDelInforme, nuevo = false) =>
  pedir<InformeOtro>('', 'No pudimos pedir el informe.', { method: 'POST', body: JSON.stringify(nuevo ? { ...auto, nuevo } : auto) });

export const listarInformes = () => pedir<InformeOtro[]>('', 'No pudimos cargar tus informes.');

export const verInforme = (id: number) => pedir<InformeOtro>(`/${id}`, 'No pudimos abrir el informe.');
