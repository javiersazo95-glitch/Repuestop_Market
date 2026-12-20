import type { GarageRegistro, LecturaKm } from '../../services/garageApi';
import { fechaCorta } from './documentacion';

const miles = (n: number) => Math.round(n).toLocaleString('es-CL');

/**
 * El gráfico del kilometraje (aprobado el 20-dic), compartido por el Historial y el informe PDF de la app, y el informe de la web (copia de mobile/utils/garage-km-grafico.ts): aquí solo se calcula dónde
 * va cada cosa. Punto lleno = verificado por un tercero; punto vacío = del dueño, o calculado desde lo que él anotó.
 */

const FUENTES: Record<string, string> = {
  USUARIO: 'Dueño',
  DUENIO: 'Dueño',
  FALLA: 'Dueño, en una falla',
  TALLER: 'Taller',
  REVISION_TECNICA: 'Revisión técnica',
  VIAJE: 'Viaje medido',
  ENTREGA: 'Cambio de dueño',
};

export const fuenteKm = (fuente: string | null | undefined): string => FUENTES[fuente ?? ''] ?? 'Sin origen';

/** Solo lo que leyó un tercero. Un viaje y una entrega parten del km que anotó el dueño: no lo verifican. */
export const kmVerificado = (fuente: string | null | undefined): boolean => fuente === 'TALLER' || fuente === 'REVISION_TECNICA';

export const LEYENDA_KM = { verificado: 'Verificado: revisión técnica o taller', propio: 'Del dueño, un viaje o una entrega' };

export type BajadaKm = { desde: LecturaKm; hasta: LecturaKm; km: number };

export function bajadasKm(lecturas: LecturaKm[]): BajadaKm[] {
  return lecturas.flatMap((l, i) => (i > 0 && l.km < lecturas[i - 1].km ? [{ desde: lecturas[i - 1], hasta: l, km: lecturas[i - 1].km - l.km }] : []));
}

/** "Bajó 5.600 km entre el 5 ago 2025 y el 12 feb 2026" */
export const textoBajada = (b: BajadaKm): string => `Bajó ${miles(b.km)} km entre el ${fechaCorta(b.desde.fecha)} y el ${fechaCorta(b.hasta.fecha)}`;

/** Las correcciones que hizo el dueño quedan como nota del sistema en el historial. */
export function correccionesKm(registros: Pick<GarageRegistro, 'tipo' | 'origen' | 'titulo' | 'detalle' | 'fecha'>[]): string[] {
  return registros
    .filter((r) => r.tipo === 'NOTA' && r.origen === 'SISTEMA' && r.titulo === 'Kilometraje corregido' && r.detalle)
    .map((r) => `Corregido el ${fechaCorta(r.fecha)}: ${(r.detalle as string).replace(/\d{4,}/g, (n) => miles(Number(n))).replace(/^De/, 'de')}`);
}

/** Dos lecturas iguales del mismo día son un solo punto; si una está verificada, queda esa. */
export function puntosUnicos(lecturas: LecturaKm[]): LecturaKm[] {
  return lecturas.reduce<LecturaKm[]>((lista, l) => {
    const previa = lista[lista.length - 1];
    if (previa && previa.fecha === l.fecha && previa.km === l.km) {
      if (!kmVerificado(previa.fuente)) lista[lista.length - 1] = l;
    } else lista.push(l);
    return lista;
  }, []);
}

const DIA = 86_400_000;
const dia = (iso: string) => Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DIA);

/** Paso "redondo" (1, 2 o 5 por una potencia de 10) para que haya de 2 a 4 líneas. */
function paso(rango: number): number {
  const base = 10 ** Math.floor(Math.log10(Math.max(rango, 1) / 3));
  return ([1, 2, 5, 10].find((n) => rango / (n * base) <= 3) ?? 10) * base;
}

export type PuntoKm = { x: number; y: number; lectura: LecturaKm; verificado: boolean; bajo: boolean };
export type GraficoKm = {
  puntos: PuntoKm[];
  lineas: { y: number; texto: string }[];
  anios: { x: number; texto: string; corte: number | null }[];
};

/** Espacio alrededor del dibujo; a la izquierda van los km, sin tocar el primer punto. */
export const MARGEN = { izq: 54, der: 14, arriba: 24, abajo: 24 };
export const X_KM = 44;

export function graficoKm(lecturas: LecturaKm[], ancho: number, alto: number): GraficoKm {
  const datos = puntosUnicos(lecturas);
  if (datos.length === 0) return { puntos: [], lineas: [], anios: [] };
  const kms = datos.map((l) => l.km);
  const salto = paso(Math.max(...kms) - Math.min(...kms) || 100);
  const minimo = Math.floor(Math.min(...kms) / salto) * salto;
  const maximo = Math.max(Math.ceil(Math.max(...kms) / salto) * salto, minimo + salto);
  const inicio = dia(datos[0].fecha);
  const fin = dia(datos[datos.length - 1].fecha);
  const util = ancho - MARGEN.izq - MARGEN.der;
  const aX = (d: number) => MARGEN.izq + (fin === inicio ? 0.5 : Math.min(1, Math.max(0, (d - inicio) / (fin - inicio)))) * util;
  const aY = (km: number) => MARGEN.arriba + ((maximo - km) / (maximo - minimo)) * (alto - MARGEN.arriba - MARGEN.abajo);

  const lineas = Array.from({ length: Math.round((maximo - minimo) / salto) + 1 }, (_, i) => {
    const km = minimo + i * salto;
    return { y: aY(km), texto: salto >= 1000 ? `${miles(km / 1000)} mil` : miles(km) };
  });

  const primero = Number(datos[0].fecha.slice(0, 4));
  const ultimo = Number(datos[datos.length - 1].fecha.slice(0, 4));
  // Con muchos años no caben todos los rótulos: se muestra uno de cada tantos.
  const cada = Math.max(1, Math.ceil((ultimo - primero + 1) / 6));
  const anios = Array.from({ length: ultimo - primero + 1 }, (_, i) => primero + i).flatMap((a) => {
    const desde = Math.max(inicio, dia(`${a}-01-01`));
    const hasta = Math.min(fin, dia(`${a}-12-31`));
    const ancho_ = aX(hasta) - aX(desde);
    const cabe = primero === ultimo || (ancho_ >= 26 && (a - primero) % cada === 0);
    return [{ x: (aX(desde) + aX(hasta)) / 2, texto: cabe ? String(a) : '', corte: a > primero ? aX(dia(`${a}-01-01`)) : null }];
  });

  return {
    puntos: datos.map((l, i) => ({ x: aX(dia(l.fecha)), y: aY(l.km), lectura: l, verificado: kmVerificado(l.fuente), bajo: i > 0 && l.km < datos[i - 1].km })),
    lineas,
    anios,
  };
}
