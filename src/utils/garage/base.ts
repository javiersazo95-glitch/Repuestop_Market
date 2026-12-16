/** Lo que las reglas portadas de la app necesitan del entorno: tonos, colores, pesos y memoria del navegador. */

export type StatusTone = 'amber' | 'blue' | 'green' | 'purple' | 'red' | 'neutral';

/** El tono de la app dicho como los de `components/vista` (`is-verde`, `is-ambar`…). */
export const TONO: Record<StatusTone, string> = {
  amber: 'ambar', blue: 'azul', green: 'verde', purple: 'morado', red: 'rojo', neutral: 'gris',
};

export const colors = {
  borderStrong: '#c5d0de',
  error: '#d6161d',
  warning: '#f2a20c',
  success: '#12945a',
};

export const formatCLP = (valor: number): string => `$${Math.round(valor).toLocaleString('es-CL')}`;

/** Misma forma que el almacenamiento de la app; en navegación privada no guarda y no falla. */
export const AsyncStorage = {
  async getItem(clave: string): Promise<string | null> {
    try { return localStorage.getItem(clave); } catch { return null; }
  },
  async setItem(clave: string, valor: string): Promise<void> {
    try { localStorage.setItem(clave, valor); } catch { /* navegación privada */ }
  },
  async removeItem(clave: string): Promise<void> {
    try { localStorage.removeItem(clave); } catch { /* navegación privada */ }
  },
};
