import type { EstadoMantencion, GarageMantencion, GarageVehiculo, NivelPermiso } from '../../services/garageApi';
import type { StatusTone } from './base';

/** Forma de la silueta que se dibuja para el vehículo. */
export type BodyKind = 'sedan' | 'hatchback' | 'suv' | 'pickup' | 'van' | 'moto';

const sinTildes = (texto: string) =>
  texto
    .normalize('NFD')
    // Los catálogos traen la "ó" de "Sedán" rota en algunos CSV: se compara solo con letras.
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/**
 * Elige la silueta según la carrocería del catálogo ("Sedán", "Hatchback/Sedan", "Pickup/SUV"...).
 * Cuando el catálogo dice varias, gana la primera que se nombra. Sin dato, un sedán.
 */
export function bodyKindFromCarroceria(carroceria: string | null | undefined): BodyKind {
  const texto = sinTildes(carroceria ?? '');
  if (!texto.trim()) return 'sedan';
  const reglas: [RegExp, BodyKind][] = [
    [/moto|cuatri/, 'moto'],
    [/pickup|camioneta/, 'pickup'],
    [/van|furg|minib|comercial|motor home|mpv/, 'van'],
    [/suv|crossover/, 'suv'],
    [/hatch|liftback|wagon/, 'hatchback'],
    [/sed|coup|cabrio|roadster|convertible/, 'sedan'],
  ];
  let mejor: { indice: number; tipo: BodyKind } | null = null;
  for (const [regla, tipo] of reglas) {
    const hallazgo = regla.exec(texto);
    if (hallazgo && (!mejor || hallazgo.index < mejor.indice)) mejor = { indice: hallazgo.index, tipo };
  }
  return mejor?.tipo ?? 'sedan';
}

const COLORES: [RegExp, string][] = [
  [/blanc|white|perla|pearl/, '#F4F6F8'],
  [/negr|black/, '#1B1F24'],
  [/plat|silver|gris claro/, '#C3C9D0'],
  [/gris|gray|grey|plomo|grafito|titan/, '#7B8591'],
  [/rojo|red|burdeo|vino|granate/, '#C62828'],
  [/azul|blue/, '#1F5FBF'],
  [/verde|green/, '#2E7D4F'],
  [/amarill|yellow|dorad|gold/, '#E9B824'],
  [/naranj|orange/, '#E8731A'],
  [/cafe|marron|brown|bronce|beige|champ/, '#8B5E3C'],
];

/** Color de pintura para la silueta a partir del texto de la fuente ("BLANCO PERLA"). Neutro si no se reconoce. */
export function paintColorFromName(color: string | null | undefined): string {
  const texto = sinTildes(color ?? '');
  return COLORES.find(([regla]) => regla.test(texto))?.[1] ?? '#9AA5B1';
}

export function estadoTone(estado: EstadoMantencion): StatusTone {
  switch (estado) {
    case 'OK':
      return 'green';
    case 'PRONTO':
      return 'amber';
    case 'TOCA':
    case 'VENCIDO':
      return 'red';
    default:
      return 'neutral';
  }
}

export function estadoLabel(estado: EstadoMantencion): string {
  switch (estado) {
    case 'OK':
      return 'Al día';
    case 'PRONTO':
      return 'Pronto';
    case 'TOCA':
      return 'Toca cambiar';
    case 'VENCIDO':
      return 'Vencido';
    default:
      return 'Sin dato';
  }
}

const miles = (n: number) => Math.abs(Math.round(n)).toLocaleString('es-CL');

/**
 * "Faltan 3.200 km", "Te pasaste por 1.000 km" o lo que falte en días. Si hay ambos, muestra el que va más
 * avanzado (el mismo que manda en la barra).
 */
export function faltanteLabel(
  m: Pick<GarageMantencion, 'estado' | 'kmRestantes' | 'diasRestantes' | 'intervaloKm' | 'intervaloMeses'>,
): string {
  if (m.estado === 'SIN_DATO') return 'Cuéntanos cuándo lo cambiaste por última vez';
  const { kmRestantes: km, diasRestantes: dias } = m;
  const avanceKm = km != null && m.intervaloKm ? (m.intervaloKm - km) / m.intervaloKm : null;
  const avanceDias = dias != null && m.intervaloMeses ? 1 - dias / (m.intervaloMeses * 30.44) : null;
  const usaDias = avanceDias != null && (avanceKm == null || avanceDias > avanceKm);
  if (!usaDias && km != null) {
    return km >= 0 ? `Faltan ${miles(km)} km` : `Te pasaste por ${miles(km)} km`;
  }
  if (dias != null) {
    if (dias < 0) return dias === -1 ? 'Venció ayer' : `Venció hace ${miles(dias)} días`;
    if (dias === 0) return 'Vence hoy';
    return dias === 1 ? 'Falta 1 día' : `Faltan ${miles(dias)} días`;
  }
  return '';
}

/**
 * Lo que falta para la próxima mantención en pocas palabras, para la píldora de la tarjeta: "en 4.200 km",
 * "en 1 mes", "atrasada 700 km". Igual que {@link faltanteLabel}, manda lo que va más avanzado.
 */
export function proximaCorta(
  m: Pick<GarageMantencion, 'estado' | 'kmRestantes' | 'diasRestantes' | 'intervaloKm' | 'intervaloMeses'> | null | undefined,
): string {
  if (!m || m.estado === 'SIN_DATO') return 'Sin datos';
  const { kmRestantes: km, diasRestantes: dias } = m;
  const avanceKm = km != null && m.intervaloKm ? (m.intervaloKm - km) / m.intervaloKm : null;
  const avanceDias = dias != null && m.intervaloMeses ? 1 - dias / (m.intervaloMeses * 30.44) : null;
  const usaDias = avanceDias != null && (avanceKm == null || avanceDias > avanceKm);
  if (!usaDias && km != null) {
    return km >= 0 ? `en ${miles(km)} km` : `atrasada ${miles(km)} km`;
  }
  if (dias == null) return 'Sin datos';
  if (dias < 0) return 'vencida';
  if (dias === 0) return 'hoy';
  if (dias < 30) return dias === 1 ? 'en 1 día' : `en ${dias} días`;
  const meses = Math.max(1, Math.round(dias / 30.44));
  return meses === 1 ? 'en 1 mes' : `en ${meses} meses`;
}

export function vehiculoTitulo(v: Pick<GarageVehiculo, 'alias' | 'marca' | 'modelo'>): string {
  if (v.alias) return v.alias;
  return [v.marca, v.modelo].filter(Boolean).join(' ') || 'Mi vehículo';
}

/**
 * "HYUNDAI ACCENT" → "Hyundai Accent". Se dejan como vienen las siglas cortas (KIA, BMW) y lo que lleva números (CX-5,
 * L200). Sin marca ni modelo, `respaldo`.
 */
export function nombreVehiculo(marca: string | null, modelo: string | null, respaldo = 'tu vehículo'): string {
  const texto = [marca, modelo].filter(Boolean).join(' ').trim();
  if (!texto) return respaldo;
  return texto
    .split(' ')
    .map((palabra) =>
      /\d/.test(palabra)
        ? palabra
        : palabra
            .split('-')
            .map((p) => (p.length <= 3 ? p : p[0].toUpperCase() + p.slice(1).toLowerCase()))
            .join('-'),
    )
    .join(' ');
}

export function formatKm(km: number | null | undefined): string {
  return km == null ? '—' : `${miles(km)} km`;
}

/** Fecha local de hoy como "YYYY-MM-DD" (el backend la valida en hora de Chile). */
export function hoyISO(ahora: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${p(ahora.getMonth() + 1)}-${p(ahora.getDate())}`;
}

/** "Vence en 5 h", "Vence en 2 días", "Vencido". Redondea hacia abajo: nunca promete más tiempo del que queda. */
export function venceEnLabel(iso: string, ahora: Date = new Date()): string {
  const ms = new Date(iso).getTime() - ahora.getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 'Vencido';
  const minutos = Math.floor(ms / 60_000);
  if (minutos < 60) return `Vence en ${Math.max(1, minutos)} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Vence en ${horas} h`;
  const dias = Math.floor(horas / 24);
  return dias === 1 ? 'Vence en 1 día' : `Vence en ${dias} días`;
}

/** Por dónde entró alguien al Garage, en palabras. */
export function viaLabel(via: string): string {
  switch (via) {
    case 'ABIERTO':
      return 'Garage abierto';
    case 'PIN':
      return 'Con tu PIN';
    case 'PERMISO':
      return 'Con tu permiso';
    case 'QR':
      return 'Con tu código QR';
    case 'CITA':
      return 'Por una cita';
    default:
      return via;
  }
}

/** Por dónde entré yo al Garage de otro vehículo, en palabras. */
export function viaConsultaLabel(via: string): string {
  switch (via) {
    case 'ABIERTO':
      return 'Garage abierto';
    case 'PIN':
      return 'Consulta con PIN';
    case 'PERMISO':
      return 'Con permiso';
    case 'QR':
      return 'Consulta por QR';
    case 'CITA':
      return 'Por una cita';
    default:
      return 'Consulta de Garage';
  }
}

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** "Hoy, 16:42", "Ayer, 11:20", "28 nov, 09:15" (con el año si no es el actual). Hora local del teléfono. */
export function fechaConsultaLabel(iso: string, ahora: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  const hora = `${p(d.getHours())}:${p(d.getMinutes())}`;
  const dia = (f: Date) => f.toDateString();
  if (dia(d) === dia(ahora)) return `Hoy, ${hora}`;
  const ayer = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - 1);
  if (dia(d) === dia(ayer)) return `Ayer, ${hora}`;
  const anio = d.getFullYear() === ahora.getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]}${anio}, ${hora}`;
}

/** "1 dic 2026, 04:19" (hora local del teléfono): para fechas de acceso, donde "hoy" no basta. */
export function fechaCompletaLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]} ${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** De dónde viene un permiso vigente. */
export function origenPermisoLabel(origen: string): string {
  switch (origen) {
    case 'MANUAL':
      return 'Se lo diste tú';
    case 'QR':
      return 'Código QR';
    case 'PIN':
      return 'Abrió con tu PIN';
    case 'CITA':
      return 'Por una cita';
    default:
      return origen;
  }
}

/** "2 dic, 12:30" (hora local del teléfono). */
export function fechaHoraLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/**
 * Salud 0-100 del vehículo calculada con sus piezas: promedio de la vida útil que le queda a cada una con dato
 * (100 - avance, entre 0 y 100). Es la misma regla del backend (GarageProgreso.puntajeSalud); se recalcula aquí para que
 * el número coincida siempre con las piezas que se ven en pantalla. Solo da 100 si todas están recién cambiadas;
 * sin ninguna con dato devuelve null (sin evaluar, no "sano").
 */
export function saludDePiezas(mantenciones: Pick<GarageMantencion, 'estado' | 'porcentaje'>[]): number | null {
  const conDato = mantenciones.filter((m) => m.estado !== 'SIN_DATO');
  if (conDato.length === 0) return null;
  const suma = conDato.reduce((acc, m) => acc + Math.max(0, Math.min(100, 100 - m.porcentaje)), 0);
  return Math.round(suma / conDato.length);
}

/** Tono del puntaje de salud: verde desde 70, ámbar desde 40, rojo bajo eso; neutro sin dato. */
export function saludTone(puntaje: number | null | undefined): StatusTone {
  if (puntaje == null) return 'neutral';
  if (puntaje >= 70) return 'green';
  if (puntaje >= 40) return 'amber';
  return 'red';
}

export type EstadoVehiculo = {
  tone: StatusTone;
  label: string;
  icon: 'alert-circle' | 'time' | 'checkmark-circle' | 'help-circle';
};

/** Insignia de la tarjeta del vehículo según la mantención que toca primero. */
export function estadoVehiculo(proxima: GarageMantencion | null | undefined): EstadoVehiculo {
  switch (proxima?.estado) {
    case 'TOCA':
    case 'VENCIDO':
      return { tone: 'red', label: 'Mantención urgente', icon: 'alert-circle' };
    case 'PRONTO':
      return { tone: 'amber', label: 'Próxima mantención', icon: 'time' };
    case 'OK':
      return { tone: 'green', label: 'Al día', icon: 'checkmark-circle' };
    default:
      return { tone: 'neutral', label: 'Sin datos', icon: 'help-circle' };
  }
}

const PESO_ESTADO: Record<EstadoMantencion, number> = { VENCIDO: 0, TOCA: 1, PRONTO: 2, OK: 3, SIN_DATO: 4 };

/** Lo más urgente primero; dentro del mismo estado, la que va más avanzada. Las sin dato al final. */
export function ordenarPorUrgencia<T extends Pick<GarageMantencion, 'estado' | 'porcentaje'>>(lista: T[]): T[] {
  return [...lista].sort((a, b) => PESO_ESTADO[a.estado] - PESO_ESTADO[b.estado] || b.porcentaje - a.porcentaje);
}

export const esUrgente = (m: Pick<GarageMantencion, 'estado'>) => m.estado === 'TOCA' || m.estado === 'VENCIDO';

/** "ene. 2025" a partir de "2025-01-14", sin pasar por la zona horaria. */
export function mesAnioLabel(fecha: string | null | undefined): string {
  const [anio, mes] = (fecha ?? '').split('-').map(Number);
  const meses = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sep.', 'oct.', 'nov.', 'dic.'];
  if (!anio || !mes || mes < 1 || mes > 12) return '';
  return `${meses[mes - 1]} ${anio}`;
}

/** Patente con separadores para mostrarla en la placa: "ABCD12" → "AB·CD·12". */
export function patenteVisual(patente: string): string {
  const limpia = patente.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return (limpia.match(/.{1,2}/g) ?? []).join('·');
}

/** Qué puede ver quien recibe acceso al Garage. */
export const NIVELES_PERMISO: { nivel: NivelPermiso; label: string; detalle: string }[] = [
  { nivel: 'FICHA_HISTORIAL', label: 'Ficha e historial', detalle: 'Estado del vehículo y los arreglos que se le han hecho.' },
  { nivel: 'FICHA', label: 'Solo ficha', detalle: 'Estado del vehículo y sus mantenciones, sin el historial.' },
];

/** El código de entrega de un traspaso: 10 letras y números, escritos como "ABCDE-23456". */
export const LARGO_CODIGO_ENTREGA = 10;

/**
 * Da forma al código mientras se escribe: mayúsculas, solo letras y números, el guion puesto solo después del
 * quinto carácter y nada más allá del décimo. `anterior` permite borrar hacia atrás sin que el guion reaparezca.
 */
export function formatearCodigoEntrega(texto: string, anterior = ''): string {
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LARGO_CODIGO_ENTREGA);
  const borrando = texto.length < anterior.length;
  if (limpio.length < 5 || (limpio.length === 5 && borrando)) return limpio;
  return `${limpio.slice(0, 5)}-${limpio.slice(5)}`;
}
