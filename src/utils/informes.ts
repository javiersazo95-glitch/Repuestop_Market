import type { AutoDelInforme, InformeOtro, SaldoInformes } from '../services/informesApi';

/** Pasada una semana los datos pueden haber cambiado: se invita a pedir uno nuevo. */
export const DIAS_VIGENTE = 7;

const delMes = (s: SaldoInformes) => Math.max(0, s.delPlan - s.usadosDelPlan);

/** Cuántos informes puede pedir ahora sin pagar. */
export const porUsar = (s: SaldoInformes) => delMes(s) + s.comprados;

/** «Te queda 1 informe de este mes», «Tienes 3 informes por usar»; vacío si hay que pagar. */
export function textoSaldo(s: SaldoInformes): string {
  const total = porUsar(s);
  if (!total) return '';
  if (!s.comprados) return total === 1 ? 'Te queda 1 informe de este mes' : `Te quedan ${total} informes de este mes`;
  return total === 1 ? 'Tienes 1 informe por usar' : `Tienes ${total} informes por usar`;
}

/** «Ya tienes este informe, del 12 de enero. Verlo o descargarlo no descuenta.» */
export function textoYaTengo(iso?: string | null): string {
  const del = iso ? `, del ${new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' })}` : '';
  return `Ya tienes este informe${del}. Verlo o descargarlo no descuenta.`;
}

/** Para pedir otra vez el mismo auto: «Pedir uno nuevo (usa 1 de 3)»; sin ninguno por usar, hay que pagarlo. */
export const textoNuevo = (s: SaldoInformes) => (porUsar(s) ? `Pedir uno nuevo (usa 1 de ${porUsar(s)})` : 'Pedir uno nuevo');

export function fechaInforme(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
}

/** La etiqueta de un informe en la lista, con el tono de `Estado`. */
export function resultadoInforme(i: Pick<InformeOtro, 'estado' | 'alertas'>): { texto: string; tono: 'ambar' | 'gris' | 'verde' | 'rojo' } {
  if (i.estado === 'GENERANDO') return { texto: 'Preparando', tono: 'ambar' };
  if (i.estado === 'FALLIDO') return { texto: 'No se pudo armar', tono: 'gris' };
  if (!i.alertas) return { texto: 'Sin alertas', tono: 'verde' };
  return { texto: i.alertas === 1 ? '1 alerta' : `${i.alertas} alertas`, tono: 'rojo' };
}

/** El auto que se estaba revisando al ir a pagar: Flow devuelve al perfil y desde ahí se sigue con él. Se borra al salir de la cuenta. */
const PENDIENTE = 'repuestop_informe_pendiente';

export function guardarAutoPendiente(auto: AutoDelInforme): void {
  try { sessionStorage.setItem(PENDIENTE, JSON.stringify(auto)); } catch { /* navegación privada: tendrá que elegirlo otra vez */ }
}

export function leerAutoPendiente(): AutoDelInforme | null {
  try {
    const auto = JSON.parse(sessionStorage.getItem(PENDIENTE) || 'null');
    if (Number.isInteger(auto?.ventaId) && auto.ventaId > 0) return { ventaId: auto.ventaId };
    return typeof auto?.patente === 'string' && auto.patente ? { patente: auto.patente } : null;
  } catch { return null; }
}

export function olvidarAutoPendiente(): void {
  try { sessionStorage.removeItem(PENDIENTE); } catch { /* navegación privada */ }
}
