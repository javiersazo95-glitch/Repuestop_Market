import type { StatusTone } from './garage/base';
import type { InformeLegalVenta, MecanicaVenta, PosicionPrecio, TipoVendedor, UsoVenta, ValorVenta } from '../services/ventasApi';

/**
 * Textos y cuentas de la venta de vehículos. La regla de bandas vive en el servidor (`VentaValor`): aquí solo se compara
 * el precio que se está escribiendo contra el mínimo y el máximo que mandó, y se dice en palabras.
 */

export const ETIQUETA_POSICION: Record<PosicionPrecio, string> = {
  BAJO: 'Bajo el promedio',
  EN_RANGO: 'Precio justo',
  SOBRE: 'Sobre el promedio',
};

/** Verde: buena oportunidad; azul: en el rango; ámbar: más caro que lo normal. */
export const TONO_POSICION: Record<PosicionPrecio, StatusTone> = { BAJO: 'green', EN_RANGO: 'blue', SOBRE: 'amber' };

/** La posición del precio contra la banda que mandó el servidor; null si no hay banda o precio. */
export function posicionEnVivo(precio: number | null | undefined, valor: ValorVenta | null | undefined): PosicionPrecio | null {
  if (!precio || precio <= 0 || !valor || valor.minimo == null || valor.maximo == null) return null;
  if (precio < valor.minimo) return 'BAJO';
  if (precio > valor.maximo) return 'SOBRE';
  return 'EN_RANGO';
}

/** Cuánto se aleja el precio del sugerido, en % redondeado y con signo; null sin referencia. */
export function diferenciaEnVivo(precio: number | null | undefined, valor: ValorVenta | null | undefined): number | null {
  if (!precio || precio <= 0 || !valor?.sugerido) return null;
  return Math.round(((precio - valor.sugerido) * 100) / valor.sugerido);
}

/** De dónde sale la referencia, para la frase del medidor. */
export function fuenteTexto(valor: ValorVenta | null | undefined): string {
  if (valor?.fuente === 'COMUNIDAD') {
    return `de ${valor.comparables ?? 'varios'} vehículos parecidos en RepuesTop`;
  }
  return 'de venta entre particulares';
}

/**
 * "8 % bajo el promedio de venta entre particulares". En el rango, si es igual al promedio lo dice así; para una
 * automotora aclara que su rango considera algo más que entre particulares.
 */
export function frasePosicion(
  posicion: PosicionPrecio | null,
  diferencia: number | null,
  valor: ValorVenta | null | undefined,
  tipo: TipoVendedor = 'PARTICULAR',
): string {
  if (!posicion || diferencia == null) return '';
  const fuente = fuenteTexto(valor);
  if (diferencia === 0) return `Igual al promedio ${fuente}.`;
  const lado = diferencia < 0 ? 'bajo' : 'sobre';
  const base = `${Math.abs(diferencia)} % ${lado} el promedio ${fuente}`;
  if (posicion === 'EN_RANGO') {
    return tipo === 'AUTOMOTORA' && diferencia > 0 ? `${base}, dentro de lo esperable para una automotora.` : `${base}, dentro del rango.`;
  }
  return `${base}.`;
}

/**
 * Dónde cae un precio en la barra del medidor (0 a 1). La barra va de un 15 % bajo el mínimo a un 15 % sobre el máximo,
 * así el rango justo queda al centro y un precio fuera de él se ve fuera.
 */
export function escalaMedidor(valor: ValorVenta): { desde: number; hasta: number } {
  const min = valor.minimo ?? 0;
  const max = valor.maximo ?? min;
  const holgura = Math.max((max - min) * 0.6, (valor.sugerido ?? max) * 0.15);
  return { desde: Math.max(0, min - holgura), hasta: max + holgura };
}

export function proporcion(precio: number, escala: { desde: number; hasta: number }): number {
  const ancho = escala.hasta - escala.desde;
  if (ancho <= 0) return 0.5;
  return Math.min(1, Math.max(0, (precio - escala.desde) / ancho));
}

/** "$9,2 M": precios cortos para los bordes del medidor. */
export function millones(precio: number | null | undefined): string {
  if (precio == null) return '';
  if (precio >= 1_000_000) {
    const m = precio / 1_000_000;
    return `$${m.toLocaleString('es-CL', { maximumFractionDigits: m >= 10 ? 0 : 1 })} M`;
  }
  return `$${precio.toLocaleString('es-CL')}`;
}

/** De dónde sale el kilometraje, dicho para quien compra. */
export const FUENTE_KM: Record<NonNullable<MecanicaVenta['kmFuente']>, string> = {
  TALLER: 'Lo registró un taller',
  REVISION_TECNICA: 'De la revisión técnica',
  USUARIO: 'Lo informó el dueño',
  FALLA: 'Lo informó el dueño',
};

/** El uso declarado por el dueño, en palabras. Solo los que tienen respuesta. */
export function usoDeclarado(uso: UsoVenta | null | undefined): { titulo: string; valor: string }[] {
  if (!uso) return [];
  const filas: { titulo: string; valor: string | null }[] = [
    {
      titulo: 'Uso',
      valor: ({ PARTICULAR: 'Particular', TRABAJO: 'Trabajo', FLOTA: 'Flota' } as Record<string, string>)[uso.uso ?? ''] ?? null,
    },
    {
      titulo: 'Se mantiene en',
      valor:
        (
          { CONCESIONARIO: 'Concesionario', TALLER: 'Taller', MIXTO: 'Concesionario y taller', PROPIO: 'El dueño' } as Record<
            string,
            string
          >
        )[uso.mantencionEn ?? ''] ?? null,
    },
    {
      titulo: 'Comprobantes',
      valor: ({ TODOS: 'Todos', ALGUNOS: 'Algunos', NINGUNO: 'Ninguno' } as Record<string, string>)[uso.comprobantes ?? ''] ?? null,
    },
    {
      titulo: 'Choques',
      valor: ({ NUNCA: 'Nunca', LEVE: 'Leve', MAYOR: 'Mayor', NO_SE: 'No sabe' } as Record<string, string>)[uso.choques ?? ''] ?? null,
    },
    {
      titulo: 'Garantía',
      valor: ({ VIGENTE: 'Vigente', NO: 'Sin garantía', NO_SE: 'No sabe' } as Record<string, string>)[uso.garantia ?? ''] ?? null,
    },
    { titulo: 'Llaves', valor: ({ DOS: 'Dos llaves', UNA: 'Una llave' } as Record<string, string>)[uso.llaves ?? ''] ?? null },
    {
      titulo: 'Duerme',
      valor: ({ TECHADO: 'Bajo techo', EXTERIOR: 'Al aire libre' } as Record<string, string>)[uso.estacionamiento ?? ''] ?? null,
    },
    { titulo: 'Modificaciones', valor: uso.modificaciones ? 'Tiene' : null },
  ];
  return filas.filter((f): f is { titulo: string; valor: string } => !!f.valor);
}

/** Cómo está el vehículo según su salud, en palabras (el número va en el anillo). */
export function saludTexto(salud: number | null | undefined): string {
  if (salud == null) return 'Aún sin datos de mantención';
  if (salud >= 80) return 'Muy buen estado de mantención';
  if (salud >= 60) return 'Buen estado de mantención';
  if (salud >= 40) return 'Tiene mantenciones por hacer';
  return 'Necesita mantención';
}

/** Teléfono chileno de 9 dígitos que empieza en 9 (lo que se escribe tras el +56). */
export const celularValido = (nueve: string): boolean => /^9\d{8}$/.test(nueve);

/** Correo con forma válida (algo@dominio.algo), sin espacios. */
export const correoValido = (correo: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim());

/** Lo que traerá el informe legal (misma lista que manda el servidor en el aviso), para el Garage abierto desde un aviso. */
export const INFORME_LEGAL_PROXIMAMENTE: InformeLegalVenta = {
  estado: 'PROXIMAMENTE',
  precio: null,
  incluye: [
    'Multas de tránsito, TAG e impagas',
    'Encargo por robo',
    'Permiso de circulación y SOAP',
    'Historial de revisiones técnicas',
    'Cantidad de dueños anteriores',
    'Remates y siniestros',
    'Llamados a revisión del fabricante',
  ],
};
