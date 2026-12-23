import { apiRequest } from './appApi';
import type { Consulta, VehiculoFlota } from './garageApi';
import { compressImageFile } from '../utils/imageCompression';

/** Comunidad del Garage (`/api/v1/comunidad`). Todo exige sesión. */
/** AUTOMOTORA: solo como vendedor de un aviso o contraparte de un chat; no es un perfil con el que se publique. */
export type PerfilComunidad = 'COMPRADOR' | 'TIENDA' | 'TALLER' | 'AUTOMOTORA';
export type TipoPublicacion = 'CONSULTA' | 'CONSEJO' | 'EXPERIENCIA';
export type TemaPublicacion = 'MANTENIMIENTO' | 'REPUESTOS' | 'OTRO';
export type OrdenFeed = 'recientes' | 'comentadas' | 'destacadas';

export type Autor = {
  usuarioId: number;
  perfil: PerfilComunidad;
  nombre: string;
  fotoUrl: string | null;
  tiendaId: number | null;
  tallerId: number | null;
  /** Solo personas: la ilustración de su vehículo principal. */
  vehiculoImagenUrl?: string | null;
};

export type Publicacion = {
  id: number;
  autor: Autor;
  tipo: TipoPublicacion;
  tema: TemaPublicacion;
  titulo: string;
  texto: string;
  vehiculo: string | null;
  fotos: string[];
  destacada: boolean;
  meGusta: number;
  comentarios: number;
  creadoEn: string;
  propia: boolean;
  meGustaMio: boolean;
  guardada: boolean;
  concursoId?: number | null;
};

export type EstadoConcurso = 'PROXIMO' | 'VIGENTE' | 'EN_REVISION' | 'FINALIZADO';

export type Concurso = {
  id: number;
  titulo: string;
  premio: string;
  descripcion: string;
  bases: string;
  iniciaEn: string;
  terminaEn: string;
  soloCompradores: boolean;
  estado: EstadoConcurso;
  participaciones: number;
  miParticipacionId: number | null;
  ganador: Autor | null;
  ganadorPublicacionId: number | null;
  /** Imagen del premio; null: la app muestra su ilustración. */
  imagenUrl?: string | null;
  /** Cuánto vale el premio en pesos, si se informa. */
  premioValor?: number | null;
};

/** Cabecera de Concursos: realizados (con ganador), participaciones y cuánto se entregó en premios. */
export type ResumenConcursos = { realizados: number; participantes: number; premiosEntregados: number };

/** Además del comentario corriente: dos respuestas de tienda y dos de taller. */
export type TipoRespuesta = 'COMENTARIO' | 'LO_TENGO' | 'LO_PUEDO_TRAER' | 'DIAGNOSTICO' | 'RECOMENDACION';

export type ProductoOfrecido = { id: number; nombre: string; imagenUrl: string | null; disponible: boolean };

export type Comentario = {
  id: number;
  autor: Autor;
  tipo: TipoRespuesta;
  producto?: ProductoOfrecido | null;
  plazoDias?: number | null;
  repuesto?: string | null;
  texto: string;
  respondeAId: number | null;
  creadoEn: string;
  propio: boolean;
  /** "Ofrecer mi vehículo": el aviso propio que va con el comentario. */
  vehiculoEnVenta?: VehiculoOfrecido | null;
};

export type VehiculoOfrecido = { id: number; titulo: string; precio: number; anio: number | null; km: number | null; imagenUrl: string | null; modalidad: 'FIJO' | 'OFERTAS' };

export type DetallePublicacion = { publicacion: Publicacion; comentarios: Comentario[] };
export type PaginaFeed = { items: Publicacion[]; hayMas: boolean };
export type MiComunidad = { apodo: string | null; normasAceptadas: boolean; suspendido: boolean; perfiles: Autor[] };
export type PerfilPublico = { usuarioId: number; perfiles: Autor[]; publicaciones: number; bloqueado: boolean
  /** Solo si la cuenta es de una automotora (aprobada, o la propia en cualquier estado). */
  automotora?: AutomotoraPublica | null;
  /** Quien mira lo sigue. */
  siguiendo?: boolean;
  /** Cuántos lo siguen. */
  seguidores?: number;
};
/** Alguien que sigo, con el perfil con que se presenta. */
export type Seguido = { autor: Autor; publicaciones: number; desde: string };

/** Cómo se presenta una automotora en su perfil: su marca y cuántos vehículos tiene publicados. */
export type AutomotoraPublica = {
  nombreFantasia: string;
  logoUrl: string | null;
  comuna: string | null;
  region: string | null;
  verificada: boolean;
  avisosActivos: number;
  desde: string | null;
};
export type Conductor = { autor: Autor; publicaciones: number };
/** Un negocio que paga por salir en la Comunidad y le toca ahora: se turnan cada 5 minutos. */
export type Promocionado = { autor: Autor; portadaUrl: string | null; comuna: string | null; lema: string | null };
export type LugarPromocionado = 'PUBLICACIONES' | 'PERSONAS';

export type NuevaPublicacion = {
  perfil: PerfilComunidad;
  tipo: TipoPublicacion;
  tema: TemaPublicacion;
  titulo: string;
  texto: string;
  fotos: string[];
  vehiculoId: number | null;
  /** Participación en un concurso: exige aceptar sus bases. */
  concursoId?: number;
  aceptaBases?: boolean;
};

export type TemaComunidad = {
  id: string;
  titulo: string;
  comentarios: number;
  meGusta: number;
  imagenUrl: string | null;
};

export const MAXIMO_TEMAS = 3;

const BASE = 'v1/comunidad';

async function leerError(response: Response, porDefecto: string): Promise<string> {
  try {
    const cuerpo = await response.json();
    if (Array.isArray(cuerpo?.errors) && cuerpo.errors.length > 0) return cuerpo.errors.join('\n');
    if (cuerpo?.message) return String(cuerpo.message);
  } catch {
    // Sin cuerpo legible: se usa el mensaje por defecto.
  }
  return porDefecto;
}

async function pedir<T>(path: string, init: RequestInit | undefined, error: string): Promise<T> {
  const response = await apiRequest(path, init, { suppressFriendlyError: true });
  if (!response.ok) throw new Error(await leerError(response, error));
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

// ---- El Garage de una persona, desde su perfil: mismas reglas que "Consultar un Garage". ----

export const flotaDeComunidad = (usuarioId: number) =>
  pedir<VehiculoFlota[]>(`${BASE}/usuarios/${usuarioId}/garage`, undefined, 'No pudimos cargar sus vehículos.');

export const pedirAccesoComunidad = (usuarioId: number, vehiculoId: number) =>
  pedir<{ solicitado: boolean }>(`${BASE}/usuarios/${usuarioId}/garage/${vehiculoId}/solicitud`, json('POST', {}), 'No pudimos enviar la solicitud.');

export const abrirGarageComunidad = (usuarioId: number, vehiculoId: number, pin: string) =>
  pedir<Consulta>(`${BASE}/usuarios/${usuarioId}/garage/${vehiculoId}/abrir`, json('POST', { pin }), 'No pudimos abrir el Garage.');

export const obtenerMiComunidad = () => pedir<MiComunidad>(`${BASE}/yo`, undefined, 'No pudimos abrir la comunidad.');

export const guardarMiComunidad = (cambios: { apodo?: string; aceptaNormas?: boolean }) =>
  pedir<MiComunidad>(`${BASE}/yo`, json('PUT', cambios), 'No pudimos guardar tus datos.');

export type FiltroFeed = {
  orden?: OrdenFeed;
  tipo?: TipoPublicacion | null;
  tema?: TemaPublicacion | null;
  autor?: number | null;
  guardadas?: boolean;
  concurso?: number | null;
  pagina?: number;
};

export function listarPublicaciones({ orden = 'recientes', tipo, tema, autor, guardadas, concurso, pagina = 0 }: FiltroFeed = {}) {
  const query = [
    `orden=${orden}`,
    tipo ? `tipo=${tipo}` : null,
    tema ? `tema=${tema}` : null,
    autor ? `autor=${autor}` : null,
    guardadas ? 'guardadas=true' : null,
    concurso ? `concurso=${concurso}` : null,
    `pagina=${pagina}`,
  ].filter(Boolean).join('&');
  return pedir<PaginaFeed>(`${BASE}/publicaciones?${query}`, undefined, 'No pudimos cargar las publicaciones.');
}

export const obtenerPublicacion = (id: number) =>
  pedir<DetallePublicacion>(`${BASE}/publicaciones/${id}`, undefined, 'No pudimos abrir la publicación.');

export const publicar = (nueva: NuevaPublicacion) =>
  pedir<Publicacion>(`${BASE}/publicaciones`, json('POST', nueva), 'No pudimos publicar.');

export type NuevoComentario = {
  perfil: PerfilComunidad;
  texto: string;
  respondeAId?: number | null;
  tipo?: TipoRespuesta;
  productoId?: number;
  plazoDias?: number;
  repuesto?: string;
  /** Un aviso propio y activo de Venta de Vehículos. */
  ventaId?: number;
};

export type RepuestoPropio = { id: number; nombre: string; imagenUrl: string | null; stock: number };

/** El catálogo de la tienda para "Lo tengo": solo lo que está publicado y con stock. */
export async function listarMisRepuestos(sellerId: string, texto = ''): Promise<RepuestoPropio[]> {
  const data = await pedir<Record<string, unknown>>(
    `v1/proveedores/${sellerId}/inventario?page=0&size=30${texto ? `&texto=${encodeURIComponent(texto)}` : ''}`,
    undefined,
    'No pudimos cargar tu catálogo.',
  );
  const items = (Array.isArray(data) ? data : ((data?.content as unknown[]) ?? [])) as Record<string, unknown>[];
  return items
    .filter((p) => p.activo !== false && p.pausado !== true && Number(p.stock) > 0)
    .map((p) => ({
      id: Number(p.id),
      nombre: String(p.nombrePublicado || p.repuestoNombre || 'Repuesto'),
      imagenUrl: Array.isArray(p.imageUrls) && typeof p.imageUrls[0] === 'string' ? p.imageUrls[0] : null,
      stock: Number(p.stock),
    }));
}

export const comentar = (publicacionId: number, cuerpo: NuevoComentario) =>
  pedir<Comentario>(`${BASE}/publicaciones/${publicacionId}/comentarios`, json('POST', cuerpo), 'No pudimos enviar tu comentario.');

export const eliminarPublicacion = (id: number) =>
  pedir<void>(`${BASE}/publicaciones/${id}`, { method: 'DELETE' }, 'No pudimos eliminar la publicación.');

export const eliminarComentario = (id: number) =>
  pedir<void>(`${BASE}/comentarios/${id}`, { method: 'DELETE' }, 'No pudimos eliminar el comentario.');

export const marcarPublicacion = (id: number, marca: 'me-gusta' | 'guardado', activa: boolean) =>
  pedir<void>(`${BASE}/publicaciones/${id}/${marca}`, { method: activa ? 'PUT' : 'DELETE' }, 'No pudimos guardar el cambio.');

export const bloquearUsuario = (usuarioId: number, bloquear: boolean) =>
  pedir<void>(`${BASE}/usuarios/${usuarioId}/bloqueo`, { method: bloquear ? 'PUT' : 'DELETE' }, 'No pudimos cambiar el bloqueo.');

/** Seguir (o dejar de seguir) a alguien de la comunidad: queda a mano en Búsqueda › Seguidos. */
export const seguirUsuario = (usuarioId: number, seguir: boolean) =>
  pedir<void>(`${BASE}/usuarios/${usuarioId}/seguir`, { method: seguir ? 'PUT' : 'DELETE' }, seguir ? 'No pudimos seguir este perfil.' : 'No pudimos dejar de seguirlo.');

/** A quiénes sigo, lo último que seguí primero. */
export const listarSeguidos = () => pedir<Seguido[]>(`${BASE}/seguidos`, undefined, 'No pudimos cargar a quiénes sigues.');

export const obtenerPerfilComunidad = (usuarioId: number) =>
  pedir<PerfilPublico>(`${BASE}/usuarios/${usuarioId}`, undefined, 'No pudimos abrir el perfil.');

export const listarConcursos = () => pedir<Concurso[]>(`${BASE}/concursos`, undefined, 'No pudimos cargar los concursos.');

export const resumenConcursos = () => pedir<ResumenConcursos>(`${BASE}/concursos/resumen`, undefined, 'No pudimos cargar el resumen.');

export const obtenerConcurso = (id: number) => pedir<Concurso>(`${BASE}/concursos/${id}`, undefined, 'No pudimos abrir el concurso.');

export const listarConductores = (busqueda = '') =>
  pedir<Conductor[]>(`${BASE}/conductores?q=${encodeURIComponent(busqueda)}`, undefined, 'No pudimos cargar los conductores.');

export const listarPromocionados = (lugar: LugarPromocionado) =>
  pedir<Promocionado[]>(`${BASE}/promocionados?lugar=${lugar}`, undefined, 'No pudimos cargar los negocios promocionados.');

/** La foto se achica y se vuelve a guardar en el navegador (sin ubicación) antes de subirla. Devuelve su dirección. */
export async function subirFotoComunidad(archivo: File): Promise<string> {
  const datos = new FormData();
  datos.append('foto', await compressImageFile(archivo), `comunidad-${Date.now()}.jpg`);
  return (await pedir<{ url: string }>(`${BASE}/fotos`, { method: 'POST', body: datos }, 'No pudimos subir la foto.')).url;
}

const conteo = (valor: unknown) => {
  const n = Math.floor(Number(valor));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Los temas más comentados, del más al menos comentado. Con un servidor sin la ruta, ninguno. */
export async function obtenerTemasMasComentados(): Promise<TemaComunidad[]> {
  const response = await apiRequest(`${BASE}/temas/mas-comentados?limite=${MAXIMO_TEMAS}`, undefined, {
    suppressFriendlyError: true,
  });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error('No pudimos cargar los temas.');
  const data = (await response.json()) as Record<string, unknown>[];
  return (Array.isArray(data) ? data : [])
    .map((tema) => ({
      id: String(tema?.id ?? ''),
      titulo: String(tema?.titulo ?? '').trim(),
      comentarios: conteo(tema?.comentarios),
      meGusta: conteo(tema?.meGusta),
      imagenUrl: typeof tema?.imagenUrl === 'string' && tema.imagenUrl ? tema.imagenUrl : null,
    }))
    .filter((tema) => tema.id && tema.titulo)
    .sort((a, b) => b.comentarios - a.comentarios)
    .slice(0, MAXIMO_TEMAS);
}
