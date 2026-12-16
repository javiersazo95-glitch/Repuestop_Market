/** "30/11/2026" a partir de "2026-11-30" (sin pasar por la zona horaria). */
export function fechaLarga(iso: string | null | undefined): string {
  const [a, m, d] = (iso ?? '').split('-').map(Number);
  if (!a || !m || !d) return '';
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${d} de ${meses[m - 1]} de ${a}`;
}

/**
 * Lee lo que escribe el usuario ("31/03/2027", "31-3-2027") y lo deja como "2027-03-31". null si no es una fecha real.
 */
export function leerFecha(texto: string): string | null {
  const m = texto.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const [, dd, mm, aaaa] = m;
  const d = Number(dd);
  const mes = Number(mm);
  const a = Number(aaaa);
  const fecha = new Date(a, mes - 1, d);
  if (fecha.getFullYear() !== a || fecha.getMonth() !== mes - 1 || fecha.getDate() !== d) return null;
  return `${a}-${String(mes).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "en 12 días", "hoy", "hace 3 días". */
export function cuandoLabel(dias: number | null | undefined): string {
  if (dias == null) return '';
  if (dias === 0) return 'vence hoy';
  if (dias === 1) return 'vence mañana';
  if (dias > 0) return `vence en ${dias} días`;
  return dias === -1 ? 'venció ayer' : `venció hace ${-dias} días`;
}
