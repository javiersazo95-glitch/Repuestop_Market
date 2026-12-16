import { formatCLP } from './garage/base';
import type { ModalidadVenta, ResumenVenta, TipoListado } from '../services/ventasApi';

export const ETIQUETA_MODALIDAD: Record<ModalidadVenta, string> = { FIJO: 'Precio fijo', OFERTAS: 'Recibe ofertas' };

export const TRACCIONES = ['Delantera (FWD)', 'Trasera (RWD)', '4x4', 'AWD'] as const;

/** "18.500 km", o nada si no se sabe. */
export function kmTexto(km: number | null | undefined): string {
  return km == null ? '' : `${km.toLocaleString('es-CL')} km`;
}

export const precioTexto = (precio: number): string => formatCLP(precio);

/** Lo que se muestra como precio de un aviso: sin precio publicado, "Recibe ofertas". */
export const SIN_PRECIO_TEXTO = 'Recibe ofertas';
export const precioAvisoTexto = (precio: number | null | undefined): string =>
  precio == null ? SIN_PRECIO_TEXTO : formatCLP(precio);
/** Para frases ("Toyota Yaris a $9.000.000"): sin precio, " (recibe ofertas)". */
export const enPrecio = (precio: number | null | undefined): string =>
  precio == null ? ' (recibe ofertas)' : ` a ${formatCLP(precio)}`;

/** "2024 • 18.500 km • Bencina", saltando lo que falta. */
export function lineaDatos(v: Pick<ResumenVenta, 'anio' | 'km' | 'combustible'>): string {
  return [v.anio ? String(v.anio) : '', kmTexto(v.km), v.combustible ?? ''].filter(Boolean).join('  •  ');
}

/** Solo dígitos y un + al inicio; lo que el backend acepta (8 a 16). */
export const telefonoValido = (t: string): boolean => /^\+?[0-9 ]{8,16}$/.test(t.trim());

/**
 * Filtro avanzado del listado de autos a la venta (mismos nombres que los parámetros del servidor). `vendedor` va como
 * `tipo` en la consulta; `automotoras` (sus dueños) solo cuenta con vendedor AUTOMOTORA, y vacío es «todas».
 */
export type FiltroVentas = {
  vendedor: TipoListado;
  automotoras: string[];
  regionId: string;
  comunaIds: string[];
  marca: string;
  modelo: string;
  carrocerias: string[];
  combustibles: string[];
  transmisiones: string[];
  tracciones: string[];
  colores: string[];
  precioMin: number | null;
  precioMax: number | null;
  anioMin: number | null;
  anioMax: number | null;
  kmMax: number | null;
  recibeOfertas: boolean;
  bajoPrecio: boolean;
};

export const FILTRO_VACIO: FiltroVentas = {
  vendedor: 'TODOS',
  automotoras: [],
  regionId: '',
  comunaIds: [],
  marca: '',
  modelo: '',
  carrocerias: [],
  combustibles: [],
  transmisiones: [],
  tracciones: [],
  colores: [],
  precioMin: null,
  precioMax: null,
  anioMin: null,
  anioMax: null,
  kmMax: null,
  recibeOfertas: false,
  bajoPrecio: false,
};

/** Atajos de precio máximo y de kilometraje máximo del panel de filtros. */
export const ATAJOS_PRECIO = [5_000_000, 8_000_000, 12_000_000, 20_000_000];
export const ATAJOS_KM = [30_000, 60_000, 100_000, 150_000];

/** Cuántos filtros hay aplicados (cada grupo cuenta una vez; un rango cuenta uno). */
export function contarFiltros(f: FiltroVentas): number {
  return [
    f.vendedor !== 'TODOS',
    !!f.regionId || f.comunaIds.length > 0,
    !!f.marca,
    f.carrocerias.length > 0,
    f.combustibles.length > 0,
    f.transmisiones.length > 0,
    f.tracciones.length > 0,
    f.colores.length > 0,
    f.precioMin != null || f.precioMax != null,
    f.anioMin != null || f.anioMax != null,
    f.kmMax != null,
    f.recibeOfertas,
    f.bajoPrecio,
  ].filter(Boolean).length;
}

/** El filtro como parámetros de la consulta (solo lo que está puesto). */
export function parametrosDeFiltro(f: FiltroVentas): string {
  const p: string[] = [];
  const uno = (k: string, v: string | number | null | undefined) => {
    if (v !== null && v !== undefined && v !== '') p.push(`${k}=${encodeURIComponent(String(v))}`);
  };
  const varios = (k: string, vs: string[]) => vs.forEach((v) => uno(k, v));
  if (f.vendedor === 'AUTOMOTORA') varios('automotora', f.automotoras);
  uno('regionId', f.regionId);
  varios('comunaId', f.comunaIds);
  uno('marca', f.marca);
  uno('modelo', f.modelo);
  varios('carroceria', f.carrocerias);
  varios('combustible', f.combustibles);
  varios('transmision', f.transmisiones);
  varios('traccion', f.tracciones);
  varios('color', f.colores);
  uno('precioMin', f.precioMin);
  uno('precioMax', f.precioMax);
  uno('anioMin', f.anioMin);
  uno('anioMax', f.anioMax);
  uno('kmMax', f.kmMax);
  if (f.recibeOfertas) p.push('recibeOfertas=true');
  if (f.bajoPrecio) p.push('bajoPrecio=true');
  return p.join('&');
}

/** Agrega o quita un valor de una lista del filtro. */
export function alternar(lista: string[], valor: string): string[] {
  return lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor];
}

/** "Solo números" de un campo de monto o año; null si queda vacío o en cero. */
export function numeroDeCampo(texto: string): number | null {
  const n = Number(texto.replace(/[^0-9]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
}
