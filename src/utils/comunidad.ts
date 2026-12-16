import type { Autor, Concurso, Conductor, EstadoConcurso, PerfilComunidad, TemaPublicacion, TipoPublicacion } from '../services/comunidadApi';

export const ETIQUETA_PERFIL: Record<PerfilComunidad, string> = { COMPRADOR: 'Conductor', TIENDA: 'Tienda', TALLER: 'Taller', AUTOMOTORA: 'Automotora' };
export const ETIQUETA_TIPO: Record<TipoPublicacion, string> = { CONSULTA: 'Consulta', CONSEJO: 'Consejo del Garage', EXPERIENCIA: 'Experiencia' };
export const ETIQUETA_TEMA: Record<TemaPublicacion, string> = { MANTENIMIENTO: 'Mantenimiento', REPUESTOS: 'Repuestos', OTRO: 'Otro' };

/** "ahora", "12 min", "4 h", "1 día", "3 sem" o la fecha. */
export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const fecha = new Date(iso);
  const minutos = Math.floor((ahora.getTime() - fecha.getTime()) / 60000);
  if (!Number.isFinite(minutos)) return '';
  if (minutos < 1) return 'ahora';
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return dias === 1 ? '1 día' : `${dias} días`;
  if (dias < 35) return `${Math.floor(dias / 7)} sem`;
  return fecha.toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Se escribe con la cara del negocio si la cuenta lo tiene; si no, como comprador. */
export function perfilPorDefecto(perfiles: Autor[]): Autor | undefined {
  return perfiles.find((p) => p.perfil === 'TALLER') ?? perfiles.find((p) => p.perfil === 'TIENDA') ?? perfiles[0];
}

export const ESTADO_CONCURSO: Record<EstadoConcurso, string> = {
  PROXIMO: 'Por comenzar',
  VIGENTE: 'Abierto',
  EN_REVISION: 'Cerrado, falta elegir ganador',
  FINALIZADO: 'Finalizado',
};

/** "cierra el 20-12-2026", "parte el …" o "cerró el …" según en qué va. */
export function plazoConcurso(c: Pick<Concurso, 'estado' | 'iniciaEn' | 'terminaEn'>): string {
  const dia = (iso: string) => new Date(iso).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' });
  if (c.estado === 'PROXIMO') return `parte el ${dia(c.iniciaEn)}`;
  return c.estado === 'VIGENTE' ? `cierra el ${dia(c.terminaEn)}` : `cerró el ${dia(c.terminaEn)}`;
}

/** Normas que se aceptan antes de escribir: las mismas de la app (borrador, falta la revisión legal). */
export const NORMAS_COMUNIDAD = [
  'Habla con respeto: nada de insultos, discriminación ni acoso.',
  'No publiques teléfonos, correos, enlaces ni redes sociales: lo que se compra o agenda, se hace dentro de RepuesTop.',
  'No muestres patentes, caras de terceros ni datos de otras personas.',
  'Las respuestas sobre fallas son orientativas y no reemplazan la revisión de un taller.',
  'No hagas publicidad repetida ni publiques información falsa.',
  'Lo que incumpla las normas puede ocultarse y tu participación puede suspenderse.',
];

export const ETIQUETA_RESPUESTA = {
  COMENTARIO: 'Comentario', LO_TENGO: 'Lo tengo', LO_PUEDO_TRAER: 'Lo puedo traer', DIAGNOSTICO: 'Posible diagnóstico', RECOMENDACION: 'Recomendación',
};

// ---- Concursos ----

/** En qué pestaña va cada concurso. Los cerrados sin ganador van con los finalizados: ya no reciben participaciones. */
export const PESTANA_DE: Record<EstadoConcurso, 'VIGENTES' | 'PROXIMOS' | 'FINALIZADOS'> = { VIGENTE: 'VIGENTES', PROXIMO: 'PROXIMOS', EN_REVISION: 'FINALIZADOS', FINALIZADO: 'FINALIZADOS' };

/** Con menos de esto para cerrar, un concurso vigente se marca «Próximo a vencer». */
export const POR_VENCER_MS = 48 * 3600 * 1000;

/** Cuánto falta hasta `iso` desde `ahora` (ms). Nunca negativo. */
export function faltante(iso: string, ahora: number) {
  const total = Math.max(0, new Date(iso).getTime() - ahora);
  const seg = Math.floor(total / 1000);
  return { dias: Math.floor(seg / 86400), horas: Math.floor((seg % 86400) / 3600), min: Math.floor((seg % 3600) / 60), seg: seg % 60, total };
}

/** Hasta cuándo corre la cuenta regresiva: el inicio si aún no parte, el cierre si está abierto; nada si ya cerró. */
export function hitoConcurso(c: Pick<Concurso, 'estado' | 'iniciaEn' | 'terminaEn'>): { etiqueta: string; iso: string } | null {
  if (c.estado === 'PROXIMO') return { etiqueta: 'Comienza en', iso: c.iniciaEn };
  return c.estado === 'VIGENTE' ? { etiqueta: 'Cierra en', iso: c.terminaEn } : null;
}

export function insigniaConcurso(c: Pick<Concurso, 'estado' | 'terminaEn'>, ahora: number): { texto: string; tono: string } {
  if (c.estado === 'VIGENTE') return new Date(c.terminaEn).getTime() - ahora < POR_VENCER_MS ? { texto: 'Próximo a vencer', tono: 'rojo' } : { texto: 'Concurso abierto', tono: 'verde' };
  if (c.estado === 'PROXIMO') return { texto: 'Próximamente', tono: 'azul' };
  return c.estado === 'EN_REVISION' ? { texto: 'Eligiendo ganador', tono: 'ambar' } : { texto: 'Finalizado', tono: 'gris' };
}

/** Montos en corto: 850.000 → "$850.000"; 2.500.000 → "$2,5 MM". */
export function montoCorto(n: number): string {
  if (n < 1_000_000) return `$${Math.round(n).toLocaleString('es-CL')}`;
  return `$${String(Math.round(n / 100_000) / 10).replace('.', ',')} MM`;
}

/** "13 dic 2026, 18:59 h". */
export function fechaHora(iso: string): string {
  const d = new Date(iso);
  const dos = (n: number) => String(n).padStart(2, '0');
  const mes = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][d.getMonth()];
  return `${d.getDate()} ${mes} ${d.getFullYear()}, ${dos(d.getHours())}:${dos(d.getMinutes())} h`;
}

export function textoCompartir(c: Pick<Concurso, 'titulo' | 'premio' | 'terminaEn'>): string {
  const cierra = new Date(c.terminaEn).toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: 'numeric' });
  return `¡Participa en «${c.titulo}» de la Comunidad RepuesTop! Premio: ${c.premio}. Cierra el ${cierra}.`;
}

/** Las bases en párrafos: separados por una línea en blanco, o por cada punto numerado. */
export const parrafosBases = (bases: string): string[] => bases.split(/\n\s*\n|\n(?=\d+\.\s)/).map((p) => p.trim()).filter(Boolean);

// ---- Búsqueda de personas ----

/** Sin mayúsculas ni tildes: "andres" encuentra a "Andrés". */
export const normalizar = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Lo que calza mientras se escribe: primero los nombres (o palabras) que empiezan así. */
export function sugerir(lista: Conductor[], texto: string): Conductor[] {
  const buscado = normalizar(texto);
  if (!buscado) return lista;
  const peso = (c: Conductor) => {
    const nombre = normalizar(c.autor.nombre);
    if (nombre.startsWith(buscado)) return 0;
    if (nombre.split(/\s+/).some((palabra) => palabra.startsWith(buscado))) return 1;
    return nombre.includes(buscado) ? 2 : 3;
  };
  return lista.map((c) => ({ c, p: peso(c) })).filter((x) => x.p < 3).sort((a, b) => a.p - b.p).map((x) => x.c);
}

/** Búsquedas recientes: quedan solo en este navegador y separadas por cuenta. */
const claveRecientes = (usuarioId: string | number) => `comunidad.busquedas-recientes.v1.${usuarioId}`;
const mismoAutor = (a: Autor, b: Autor) => a.usuarioId === b.usuarioId && a.perfil === b.perfil;

export function leerRecientes(usuarioId: string | number): Autor[] {
  try {
    const lista = JSON.parse(localStorage.getItem(claveRecientes(usuarioId)) ?? '[]');
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

export function guardarRecientes(usuarioId: string | number, lista: Autor[]): Autor[] {
  try { localStorage.setItem(claveRecientes(usuarioId), JSON.stringify(lista)); } catch { /* sin almacenamiento: solo no se recuerda */ }
  return lista;
}

/** La última elegida queda primera, sin repetirse. */
export const recordarBusqueda = (usuarioId: string | number, autor: Autor) =>
  guardarRecientes(usuarioId, [autor, ...leerRecientes(usuarioId).filter((a) => !mismoAutor(a, autor))].slice(0, 10));
export const olvidarBusqueda = (usuarioId: string | number, autor: Autor) =>
  guardarRecientes(usuarioId, leerRecientes(usuarioId).filter((a) => !mismoAutor(a, autor)));
