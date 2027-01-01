import { apiRequest } from './appApi';
import type { Declaracion } from '../utils/garage/declaracion';
import type { FilaInforme } from './informesApi';

/** Garage del dueño del vehículo (backend `/v1/garage/vehiculos`). */

export type EstadoMantencion = 'SIN_DATO' | 'OK' | 'PRONTO' | 'TOCA' | 'VENCIDO';

export type GarageVehiculo = {
  id: number;
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  version: string | null;
  color: string | null;
  carroceria: string | null;
  combustible: string | null;
  alias: string | null;
  kmMensualEstimado: number;
  modoLlave: 'ABIERTO' | 'CERRADO';
  vehiculoCatalogoId: number | null;
  /** Km estimado hoy (última lectura más el ritmo mensual); null si aún no hay ninguna lectura. */
  kmActual: number | null;
  kmUltimaLectura: number | null;
  fechaUltimaLectura: string | null;
  /** 0-100, o null si ninguna mantención tiene dato todavía. */
  saludPuntaje: number | null;
  /** Foto genérica según carrocería y color; null si no hay una que calce (se dibuja la silueta). */
  imagenUrl?: string | null;
  /** La mantención con dato que va más avanzada; null si ninguna tiene dato. */
  proxima?: GarageMantencion | null;
};

export type GarageMantencion = {
  codigo: string;
  nombre: string;
  descripcion: string | null;
  icono: string | null;
  aviso: string | null;
  intervaloKm: number | null;
  intervaloMeses: number | null;
  intervaloPropio: boolean;
  estado: EstadoMantencion;
  /** Avance redondeado; puede pasar de 100 cuando está vencido. */
  porcentaje: number;
  kmRestantes: number | null;
  diasRestantes: number | null;
  ultimoKm: number | null;
  ultimaFecha: string | null;
};

export type GarageDetalle = {
  vehiculo: GarageVehiculo;
  mantenciones: GarageMantencion[];
};

export type MantencionCambio = {
  ultimoKm?: number;
  /** "2026-12-01". */
  ultimaFecha?: string;
  intervaloKm?: number;
  intervaloMeses?: number;
  restablecerIntervalos?: boolean;
};

const BASE = 'v1/garage/vehiculos';

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json();
    if (Array.isArray(body?.errors) && body.errors.length > 0) return body.errors.join('\n');
    if (body?.message) return String(body.message);
  } catch {
    // Sin cuerpo legible: se usa el mensaje por defecto.
  }
  return fallback;
}

async function call<T>(path: string, init: RequestInit | undefined, fallback: string): Promise<T> {
  const response = await apiRequest(path, init, { suppressFriendlyError: true });
  if (!response.ok) throw Object.assign(new Error(await readError(response, fallback)), { status: response.status });
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export function listarGarage(): Promise<GarageVehiculo[]> {
  return call(BASE, undefined, 'No pudimos cargar tu Garage.');
}

/** El vehículo con estrella (sin marcar, el primero). Su imagen es tu cara en la Comunidad. */
export function obtenerPrincipal(): Promise<{ vehiculoId: number | null }> {
  return call('v1/garage/principal', undefined, 'No pudimos cargar tu vehículo principal.');
}

export function marcarPrincipal(vehiculoId: number): Promise<{ vehiculoId: number }> {
  return call(`v1/garage/principal/${vehiculoId}`, json('PUT', {}), 'No pudimos marcarlo como principal.');
}

export function agregarAlGarage(patente: string): Promise<GarageVehiculo> {
  return call(BASE, json('POST', { patente }), 'No pudimos agregar el vehículo.');
}

export function obtenerGarageVehiculo(id: number): Promise<GarageDetalle> {
  return call(`${BASE}/${id}`, undefined, 'No pudimos cargar el vehículo.');
}

/** Tasación fiscal y valores de mercado de GetAPI (todo null si la API aún no tiene datos de la patente). */
export type GarageTasacion = {
  tasacionFiscal: number | null;
  anioFiscal: number | null;
  /** Promedio de venta entre particulares y su banda. */
  precioVenta: number | null;
  precioVentaMin: number | null;
  precioVentaMax: number | null;
  /** Lo que ofrece una automotora por el vehículo (retoma). */
  precioAutomotora: number | null;
  consultadaAt: string | null;
};

export function obtenerTasacion(id: number): Promise<GarageTasacion> {
  return call(`${BASE}/${id}/tasacion`, undefined, 'No pudimos cargar la tasación.');
}

export function actualizarGarageVehiculo(
  id: number,
  cambios: { alias?: string | null; kmMensualEstimado?: number },
): Promise<GarageVehiculo> {
  return call(`${BASE}/${id}`, json('PATCH', cambios), 'No pudimos guardar los cambios.');
}

export function quitarDelGarage(id: number): Promise<void> {
  return call(`${BASE}/${id}`, { method: 'DELETE' }, 'No pudimos quitar el vehículo.');
}

export function registrarKilometraje(id: number, km: number): Promise<GarageVehiculo> {
  return call(`${BASE}/${id}/kilometraje`, json('POST', { km }), 'No pudimos guardar el kilometraje.');
}

export function marcarMantencion(id: number, codigo: string, cambio: MantencionCambio = {}): Promise<GarageDetalle> {
  return call(
    `${BASE}/${id}/mantenciones/${encodeURIComponent(codigo)}`,
    json('PUT', cambio),
    'No pudimos actualizar la mantención.',
  );
}

export type RepuestoRecomendado = {
  proveedorProductoId: number;
  repuestoId: number;
  nombre: string;
  marca: string | null;
  precio: number | null;
  proveedor: string | null;
  comuna: string | null;
  imagenUrl: string | null;
  stock: number | null;
  destacado: boolean;
  universal: boolean;
  modoPrecio: string | null;
  condicion?: string | null;
  precioAnterior?: number | null;
};

export type TallerRecomendado = {
  id: number;
  nombre: string;
  logoUrl: string | null;
  comuna: string | null;
  /** null si no se mandó la ubicación o el taller no tiene coordenadas. */
  distanciaKm: number | null;
  /** Hace el servicio exacto de esta mantención. */
  hace: boolean;
  especialistaMarca: boolean;
  motivo: string;
  precioDesde: number | null;
  calificacion: number | null;
  opiniones: number;
  puedeAgendar: boolean;
  destacado?: boolean;
};

export type Recomendacion = {
  codigo: string;
  nombre: string;
  marca: string | null;
  /** El auto no calzó con el catálogo: no se muestran repuestos (no se puede asegurar que sirvan). */
  vehiculoSinCatalogo: boolean;
  repuestos: RepuestoRecomendado[];
  talleres: TallerRecomendado[];
  /** Las fichas del catálogo de esos repuestos (misma forma que usa la vista Repuestos). */
  fichas?: Record<string, unknown>[] | null;
};

/** Repuestos compatibles y talleres para una mantención. La ubicación es opcional: ordena los talleres por cercanía. */
export function obtenerRecomendaciones(
  id: number,
  codigo: string,
  ubicacion?: { latitude: number; longitude: number } | null,
): Promise<Recomendacion> {
  const query = ubicacion ? `?lat=${ubicacion.latitude}&lng=${ubicacion.longitude}` : '';
  return call(
    `${BASE}/${id}/mantenciones/${encodeURIComponent(codigo)}/recomendaciones${query}`,
    undefined,
    'No pudimos cargar las recomendaciones.',
  );
}

/** Un repuesto que el dueño ya compró para este auto; `estado` es el del pedido en esa tienda. */
export type CompraPieza = {
  /** Pieza del Garage a la que corresponde; null si no es de ninguna. */
  codigo: string | null;
  cantidad: number;
  pedidoId: number;
  proveedorProductoId: number;
  nombre: string;
  tienda: string | null;
  estado: string;
  tipoEnvio: string | null;
  fechaCompra: string;
  /** Primera foto propia de la publicación; null si no tiene. */
  imagenUrl?: string | null;
};

export function obtenerComprasPiezas(id: number): Promise<CompraPieza[]> {
  return call(`${BASE}/${id}/compras-piezas`, undefined, 'No pudimos revisar tus compras.');
}

export type CatalogoMantencion = {
  codigo: string;
  nombre: string;
  descripcion: string | null;
  icono: string | null;
  /** Subcategorías del catálogo de repuestos donde se busca esta pieza. */
  subcategorias?: { id: number; nombre: string; categoriaId: number }[];
};

/** Catálogo de mantenciones del Garage: el taller marca cuáles dejó al día al registrar el resultado de una cita. */
export function listarCatalogoMantenciones(): Promise<CatalogoMantencion[]> {
  return call('v1/garage/mantenciones', undefined, 'No pudimos cargar las mantenciones.');
}

export type RegistroTipo = 'MANTENCION' | 'REPARACION' | 'COMPRA_REPUESTO' | 'FALLA' | 'NOTA';

export type GarageRegistro = {
  id: number;
  tipo: RegistroTipo;
  titulo: string;
  detalle: string | null;
  km: number | null;
  /** "2026-11-30". */
  fecha: string;
  costo: number | null;
  /** Códigos de las mantenciones que este arreglo dejó al día. */
  itemsMantencion: string[] | null;
  origen: 'USUARIO' | 'TALLER' | 'SISTEMA';
  /** Lo registró un taller: sello "Verificado por taller". */
  verificado: boolean;
  tallerId: number | null;
  tallerNombre: string | null;
  /** Lo que dejó escrito el taller al cerrar la cita (el "trabajo realizado" va en `detalle`). */
  diagnostico?: string | null;
  observaciones?: string | null;
  /** Si es de RepuesTop trae `productoId` (su publicación, para abrir el detalle) e `imagenUrl`. */
  repuestos?: { nombre: string; cantidad: number; productoId?: number | null; imagenUrl?: string | null }[] | null;
  /** Piezas compradas en RepuesTop para este arreglo; pedido y precio llegan solo a quien las compró. */
  piezasCompradas?: {
    nombre: string;
    cantidad: number | null;
    productoId: number | null;
    imagenUrl: string | null;
    tienda: string | null;
    /** La casa de repuestos: su perfil y su logo (vacíos en registros anteriores). */
    tiendaId?: number | null;
    tiendaLogoUrl?: string | null;
    pedidoId: number | null;
    precio: number | null;
  }[] | null;
  /** Lo que pidió el diagnóstico y cómo se consiguió cada repuesto (trabajos que vienen de uno). */
  repuestosSugeridos?: {
    nombre: string;
    cantidad: number | null;
    subcategoriaId: number | null;
    categoriaId: number | null;
    subcategoriaNombre: string | null;
    categoriaNombre: string | null;
    origen: 'REPUESTOP' | 'FUERA' | 'PENDIENTE';
  }[] | null;
  /** Logo del taller. */
  tallerImagenUrl?: string | null;
  /** La cita de la que nace (lo que registró un taller). */
  agendamientoId?: number | null;
  /** Nota promedio y cantidad de opiniones del taller (null si aún no tiene). */
  tallerNota?: number | null;
  tallerResenas?: number | null;
};

export const REGISTROS_POR_PAGINA = 20;

export type RegistroNuevo = {
  tipo: 'MANTENCION' | 'REPARACION' | 'COMPRA_REPUESTO' | 'NOTA';
  titulo: string;
  detalle?: string | null;
  km?: number | null;
  /** "2026-12-01". */
  fecha?: string | null;
  costo?: number | null;
  itemsMantencion?: string[] | null;
};

/** El dueño anota un arreglo en el historial (queda como "Registro propio", sin sello de taller). */
export function crearRegistro(id: number, registro: RegistroNuevo): Promise<GarageRegistro> {
  return call(`${BASE}/${id}/registros`, json('POST', registro), 'No pudimos guardar el arreglo.');
}

/** Lo que el dueño declaró de su vehículo (dueños, choques, uso, llaves...). Vacío si nunca contestó. */
export function obtenerDeclaracion(id: number): Promise<Declaracion> {
  return call(`${BASE}/${id}/declaracion`, undefined, 'No pudimos cargar lo que declaraste del vehículo.');
}

export function guardarDeclaracion(id: number, declaracion: Declaracion): Promise<Declaracion> {
  const { actualizadoEn: _omitida, ...cuerpo } = declaracion;
  return call(`${BASE}/${id}/declaracion`, json('PUT', cuerpo), 'No pudimos guardar lo que declaraste.');
}

/** Bitácora de arreglos del vehículo, del más reciente al más antiguo. */
export function listarRegistros(id: number, pagina = 0): Promise<GarageRegistro[]> {
  return call(
    `${BASE}/${id}/registros?pagina=${pagina}&tamano=${REGISTROS_POR_PAGINA}`,
    undefined,
    'No pudimos cargar el historial.',
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Llave digital: el dueño decide quién ve su Garage; talleres, tiendas y personas con permiso lo consultan.
// ---------------------------------------------------------------------------------------------------------------------

export type ModoLlave = 'ABIERTO' | 'CERRADO';
export type NivelPermiso = 'FICHA' | 'FICHA_HISTORIAL';
export type TipoIdentidad = 'TALLER' | 'TIENDA' | 'PERSONA';

export type Llave = { modo: ModoLlave; tienePin: boolean };

export type Permiso = {
  id: number;
  /** null en un QR que nadie abrió todavía. */
  usuarioId: number | null;
  nombre: string | null;
  tipo: TipoIdentidad | null;
  nivel: NivelPermiso;
  origen: 'MANUAL' | 'QR' | 'CITA' | 'PIN';
  expiraAt: string;
  creadoAt: string;
};

export type Vista = { nombre: string; tipo: TipoIdentidad; via: 'ABIERTO' | 'PIN' | 'PERMISO' | 'QR' | 'CITA'; fecha: string };

export type Destinatario = {
  usuarioId: number;
  nombre: string;
  tipo: TipoIdentidad;
  comuna: string | null;
  imagenUrl: string | null;
};

export type QrGenerado = { permisoId: number; token: string; expiraAt: string };

/** Duraciones que acepta el servidor, en horas. */
export const HORAS_PERMISO = { DIA: 24, DOS_DIAS: 48, TRES_DIAS: 72, SEMANA: 168, MES: 720 } as const;

/** Una solicitud mía que impide pedir otra: la que espera respuesta o la rechazada hace poco. */
export type SolicitudVigente = 'EN_REVISION' | 'RECHAZADA';

export type FichaGarage = {
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  version: string | null;
  color: string | null;
  carroceria: string | null;
  combustible: string | null;
  kmActual: number | null;
  saludPuntaje: number | null;
  nivel: NivelPermiso;
  via: 'ABIERTO' | 'PIN' | 'PERMISO' | 'QR' | 'CITA';
  mantenciones: GarageMantencion[];
  registros: GarageRegistro[];
  imagenUrl?: string | null;
  /** Lo que sirve a quien piensa comprarlo (documentos, kilometraje, tasación y comparación). Puede no venir. */
  compra?: CompraVehiculo | null;
};

/** Una lectura del odómetro: fecha "YYYY-MM-DD", km y de dónde salió (dueño, taller o estimado). */
export type LecturaKm = { fecha: string; km: number; fuente: string | null };

/** Vehículos parecidos de la comunidad (marca, modelo y carrocería) con precio de venta conocido. */
export type Comparables = { cantidad: number; promedio: number | null; minimo: number | null; maximo: number | null };

export type CompraVehiculo = {
  documentos: DocumentoVehiculo[];
  lecturasKm: LecturaKm[];
  tasacion: GarageTasacion | null;
  comparables: Comparables | null;
  /** Multas, encargo por robo, revisión técnica y recalls ya guardados; ausente en fichas antiguas. */
  antecedentes?: Antecedente[];
  /** Lo que declaró el dueño actual; null si no contestó (o si lo declaró un dueño anterior). */
  declaracion?: Declaracion | null;
};

/**
 * Resultado de mirar un garage ajeno. `acceso` false es "cerrado": con `requierePin` se puede abrir con el PIN del dueño.
 * La `ficha` solo viene con acceso.
 */
export type Consulta = {
  acceso: boolean;
  requierePin: boolean;
  ficha: FichaGarage | null;
  /** Cerrado: en qué está mi solicitud, si algo la frena. */
  solicitud?: SolicitudVigente | null;
  /** Lo general del vehículo (foto, marca, modelo, año), también si está cerrado. */
  vehiculo?: ResumenVehiculo | null;
};

export type ResumenVehiculo = {
  /** Es el mismo que trae la flota de un usuario: sirve para reconocer el vehículo sea cual sea la vía. */
  vehiculoId?: number;
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  carroceria: string | null;
  color: string | null;
  imagenUrl: string | null;
};

export function obtenerLlave(id: number): Promise<Llave> {
  return call(`${BASE}/${id}/llave`, undefined, 'No pudimos cargar la llave.');
}

export function configurarLlave(id: number, cambio: { modo?: ModoLlave; pin?: string; quitarPin?: boolean }): Promise<Llave> {
  return call(`${BASE}/${id}/llave`, json('PUT', cambio), 'No pudimos guardar la llave.');
}

export function listarPermisos(id: number): Promise<Permiso[]> {
  return call(`${BASE}/${id}/permisos`, undefined, 'No pudimos cargar los permisos.');
}

export function otorgarPermiso(id: number, usuarioId: number, horas: number, nivel: NivelPermiso): Promise<Permiso> {
  return call(`${BASE}/${id}/permisos`, json('POST', { usuarioId, horas, nivel }), 'No pudimos dar el permiso.');
}

export function crearQrGarage(id: number, horas: number, nivel: NivelPermiso): Promise<QrGenerado> {
  return call(`${BASE}/${id}/permisos/qr`, json('POST', { horas, nivel }), 'No pudimos crear el QR.');
}

export function revocarPermiso(id: number, permisoId: number): Promise<void> {
  return call(`${BASE}/${id}/permisos/${permisoId}`, { method: 'DELETE' }, 'No pudimos quitar el acceso.');
}

/** Visitas por página: el servidor las entrega de a 10 (las más recientes primero). */
export const VISTAS_POR_PAGINA = 10;

export function listarVistas(id: number, pagina = 0): Promise<Vista[]> {
  return call(`${BASE}/${id}/vistas?pagina=${pagina}`, undefined, 'No pudimos cargar las visitas.');
}

/** A quién darle permiso: talleres y tiendas por nombre; una persona solo con su email completo. */
export function buscarDestinatarios(texto: string): Promise<Destinatario[]> {
  return call(`v1/garage/destinatarios?q=${encodeURIComponent(texto.trim())}`, undefined, 'No pudimos buscar.');
}

/** Una consulta que hice: qué vehículo miré, por qué vía y cuándo. */
export type ConsultaHistorial = {
  id: number;
  patente: string;
  marca: string | null;
  modelo: string | null;
  carroceria: string | null;
  color: string | null;
  imagenUrl?: string | null;
  via: Vista['via'];
  fecha: string;
  vehiculoId?: number;
  /** Ya usó una consulta en este auto este mes: volver a verlo no descuenta. */
  esteMes?: boolean;
};

/** Una coincidencia de la búsqueda por nombre: "Ana P.", su foto y cuántos vehículos tiene. */
export type CompradorEncontrado = { usuarioId: number; nombre: string; imagenUrl: string | null; vehiculos: number };

/**
 * Un vehículo de la flota de un comprador. Sin `via` está cerrado para mí: no vienen la patente, la versión ni el
 * combustible, y con `requierePin` se abre con el PIN del dueño.
 */
export type VehiculoFlota = {
  vehiculoId: number;
  patente: string | null;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  version: string | null;
  combustible: string | null;
  carroceria: string | null;
  color: string | null;
  imagenUrl?: string | null;
  via: Vista['via'] | null;
  requierePin: boolean;
  /** En qué está mi solicitud sobre este vehículo, si algo la frena. */
  solicitud?: SolicitudVigente | null;
};

export function listarConsultas(): Promise<ConsultaHistorial[]> {
  return call('v1/garage/consultas', undefined, 'No pudimos cargar tu historial.');
}

export function buscarCompradores(texto: string): Promise<CompradorEncontrado[]> {
  return call('v1/garage/consultas/compradores', json('POST', { texto: texto.trim() }), 'No pudimos buscar.');
}

/** `usuarioId` viene de la búsqueda y `texto` es lo que se escribió para hallarlo: el servidor comprueba que coincidan. */
export function flotaDeUsuario(usuarioId: number, texto: string): Promise<VehiculoFlota[]> {
  return call(
    'v1/garage/consultas/usuario',
    json('POST', { usuarioId, texto: texto.trim() }),
    'No pudimos cargar sus vehículos.',
  );
}

export function abrirDeFlota(usuarioId: number, texto: string, vehiculoId: number, pin: string): Promise<Consulta> {
  return call(
    'v1/garage/consultas/usuario/abrir',
    json('POST', { usuarioId, texto: texto.trim(), vehiculoId, pin }),
    'No pudimos abrir el Garage.',
  );
}

// ------------------------------------------------------------------ solicitudes de acceso

/** A qué vehículo se pide acceso: por patente, desde la flota buscada o desde la flota de quien me pidió. */
export type PedidoDeAcceso =
  | { patente: string }
  | { usuarioId: number; texto: string; vehiculoId: number }
  | { solicitudId: number; vehiculoId: number };

/** Una solicitud recibida: quién pide y cuál de mis vehículos. */
export type SolicitudAcceso = {
  id: number;
  nombre: string;
  tipo: TipoIdentidad;
  imagenUrl: string | null;
  vehiculoId: number;
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  fecha: string;
  estado: 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'VENCIDA';
  /** Para dibujar mi vehículo en la tarjeta. */
  carroceria?: string | null;
  color?: string | null;
  vehiculoImagenUrl?: string | null;
  /** Cuándo la respondí. */
  respondidaAt?: string | null;
  /** En una aceptada: hasta cuándo ve (o cuándo se lo quité) y cómo está ese acceso. */
  accesoHasta?: string | null;
  accesoEstado?: 'VIGENTE' | 'VENCIDO' | 'QUITADO' | 'FINALIZADO' | null;
};

/** Una solicitud que envié. `patente` es null si pedí desde una flota y no tengo acceso. */
export type SolicitudEnviada = {
  id: number;
  patente: string | null;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  carroceria: string | null;
  color: string | null;
  imagenUrl?: string | null;
  estado: 'EN_REVISION' | 'ACEPTADA' | 'RECHAZADA' | 'VENCIDA' | 'ACCESO_VENCIDO';
  fecha: string;
};

export type PerfilSolicitante = {
  solicitud: SolicitudAcceso;
  estado: 'PENDIENTE' | 'ACEPTADA';
  comuna: string | null;
  miembroDesde: string | null;
  vehiculos: VehiculoFlota[];
};

const SOLICITUDES = 'v1/garage/solicitudes';

export function pedirAcceso(pedido: PedidoDeAcceso): Promise<{ solicitado: boolean }> {
  return call(SOLICITUDES, json('POST', pedido), 'No pudimos enviar la solicitud.');
}

export function listarSolicitudes(): Promise<SolicitudAcceso[]> {
  return call(SOLICITUDES, undefined, 'No pudimos cargar las solicitudes.');
}

export function listarSolicitudesEnviadas(): Promise<SolicitudEnviada[]> {
  return call(`${SOLICITUDES}/enviadas`, undefined, 'No pudimos cargar tus solicitudes.');
}

export function perfilSolicitante(id: number): Promise<PerfilSolicitante> {
  return call(`${SOLICITUDES}/${id}`, undefined, 'No pudimos cargar el perfil.');
}

export function aceptarSolicitud(id: number, horas: number): Promise<void> {
  return call(`${SOLICITUDES}/${id}/aceptar`, json('POST', { horas }), 'No pudimos aceptar la solicitud.');
}

export function rechazarSolicitud(id: number): Promise<void> {
  return call(`${SOLICITUDES}/${id}/rechazar`, { method: 'POST' }, 'No pudimos rechazar la solicitud.');
}

/** Si aparezco cuando alguien busca por nombre (vale para toda la cuenta). */
export type PreferenciasGarage = { apareceEnBusqueda: boolean };

export function obtenerPreferenciasGarage(): Promise<PreferenciasGarage> {
  return call('v1/garage/preferencias', undefined, 'No pudimos cargar tu preferencia.');
}

export function guardarPreferenciasGarage(apareceEnBusqueda: boolean): Promise<PreferenciasGarage> {
  return call('v1/garage/preferencias', json('PUT', { apareceEnBusqueda }), 'No pudimos guardar tu preferencia.');
}

/** La última consulta con acceso, para que la vista del garaje no la vuelva a pedir (ni deje otra visita). */
const consultasRecientes = new Map<string, Consulta>();

export function recordarConsulta(consulta: Consulta): void {
  if (consulta.acceso && consulta.ficha) consultasRecientes.set(consulta.ficha.patente, consulta);
}

/** La entrega una sola vez: al volver a entrar se consulta de nuevo (el acceso pudo vencer). */
export function tomarConsultaRecordada(patente: string): Consulta | null {
  const consulta = consultasRecientes.get(patente) ?? null;
  consultasRecientes.delete(patente);
  return consulta;
}

/** Una mantención que toca o viene pronto, con cuándo en palabras ("Vencida", "En 3.000 km"). */
export type ProximaMantencion = { codigo: string; nombre: string; estado: EstadoMantencion; detalle: string };

/** Lo que Repuestín cuenta de un vehículo ajeno y su modelo, con datos de RepuesTop. */
export type AnalisisGarage = {
  relacion: 'MISMO_MODELO' | 'MISMA_MARCA' | 'DISTINTO' | 'SIN_GARAGE';
  miVehiculo: {
    id: number;
    patente: string;
    marca: string | null;
    modelo: string | null;
    anio: number | null;
    version: string | null;
  } | null;
  modelo: string;
  garagesDelModelo: number;
  fallasTotal: number;
  fallasConDiagnostico: number;
  fallasPorCategoria: { clave: string; nombre: string; cantidad: number }[];
  cambiosFrecuentes: { clave: string; nombre: string; cantidad: number }[];
  talleresDelModelo: { tallerId: number; nombre: string; trabajos: number }[];
  proximas: ProximaMantencion[];
  paraMiAuto: ProximaMantencion[];
  kmAnual: number | null;
  uso: string | null;
  consejos: string[];
};

export function obtenerAnalisisGarage(patente: string): Promise<AnalisisGarage> {
  return call(`v1/garage/consulta/${encodeURIComponent(patente)}/analisis`, undefined, 'Repuestín no pudo revisar este vehículo.');
}

export function consultarGarage(patente: string): Promise<Consulta> {
  return call(`v1/garage/consulta/${encodeURIComponent(patente)}`, undefined, 'No pudimos consultar el Garage.');
}

export function abrirGarageConPin(patente: string, pin: string): Promise<Consulta> {
  return call(`v1/garage/consulta/${encodeURIComponent(patente)}/abrir`, json('POST', { pin }), 'No pudimos abrir el Garage.');
}

export function canjearQrGarage(token: string): Promise<Consulta> {
  return call(`v1/garage/compartido/${encodeURIComponent(token)}`, undefined, 'Este código no es válido o ya venció.');
}

/** Enlace que lleva el QR: la cámara del teléfono lo abre en la web y el escáner de la app también lo reconoce. */
export function enlaceQrGarage(token: string): string {
  return `${window.location.origin}/garage/compartido/${token}`;
}

/** El token que viaja en un enlace del QR (o un token suelto); null si no parece uno. */
export function tokenDeEnlaceQr(texto: string): string | null {
  const limpio = (texto || '').trim();
  const m = /(?:garage\/compartido\/)?([A-Za-z0-9_-]+\.[0-9]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(limpio);
  return m ? m[1] : null;
}

// ------------------------------------------------------------------ feedback

/** Opinión sobre una sección del Garage (botón "i"): si le sirvió y, opcional, un comentario. */
export function enviarFeedbackGarage(seccion: string, util: boolean | null, comentario?: string): Promise<void> {
  return call(
    'v1/garage/feedback',
    json('POST', { seccion, util, comentario: comentario?.trim() || null }),
    'No pudimos enviar tu opinión.',
  );
}

// ------------------------------------------------------------------ documentos

export type TipoDocumento = 'REVISION_TECNICA' | 'PERMISO_CIRCULACION' | 'SOAP';
export type EstadoDocumento = 'AL_DIA' | 'PRONTO' | 'VENCIDO' | 'SIN_DATO';

export type DocumentoVehiculo = {
  tipo: TipoDocumento;
  nombre: string;
  /** "YYYY-MM-DD". */
  vence: string | null;
  /** true cuando la fecha la estimamos (calendario por patente o 31 de marzo) y no la anotó el dueño. */
  estimado: boolean;
  estado: EstadoDocumento;
  dias: number | null;
  detalle: string;
};

export function obtenerDocumentos(id: number): Promise<DocumentoVehiculo[]> {
  return call(`${BASE}/${id}/documentos`, undefined, 'No pudimos cargar los documentos.');
}

/** `vence` null vuelve a la fecha estimada. */
export function actualizarDocumento(id: number, tipo: TipoDocumento, vence: string | null): Promise<DocumentoVehiculo[]> {
  return call(`${BASE}/${id}/documentos/${tipo}`, json('PUT', { vence }), 'No pudimos guardar la fecha.');
}

export type TipoArchivo = TipoDocumento | 'CAV';
export type TipoAntecedente = 'MULTAS_TAG' | 'MULTAS_TRANSITO' | 'MULTAS_IMPAGAS' | 'ENCARGO_ROBO' | 'RECALL';

/** Una multa, una revisión o un encargo, tal como lo entrega la fuente. */
export type ItemAntecedente = { titulo: string; detalle: string | null; fecha: string | null; monto: number | null; estado: string | null };

/** Multas o encargo por robo. `SIN_CONSULTA` mientras no haya fuente: no significa "sin multas". */
export type Antecedente = {
  /** Revisión técnica y permiso solo vienen si la fuente tiene dato: complementan lo que anota el dueño. */
  tipo: TipoAntecedente | 'REVISION_TECNICA' | 'PERMISO_CIRCULACION';
  estado: 'SIN_CONSULTA' | 'SIN_REGISTROS' | 'CON_REGISTROS';
  monto: number | null;
  registros: number | null;
  consultadoAt: string | null;
  fuente: string | null;
  nota?: string | null;
  /** Sitio oficial donde verlo o descargarlo: la fuente no entrega PDF. */
  portalUrl?: string | null;
  items?: ItemAntecedente[];
};

export type ArchivoDocumento = { tipo: TipoArchivo; nombre: string; tamano: number; subidoAt: string };

export type EventoDocumento = {
  id: number;
  tipo: TipoArchivo;
  accion: 'FECHA_ANOTADA' | 'FECHA_ESTIMADA' | 'ARCHIVO_SUBIDO' | 'ARCHIVO_ELIMINADO';
  vence: string | null;
  fecha: string;
};

export type Documentacion = {
  documentos: DocumentoVehiculo[];
  antecedentes: Antecedente[];
  archivos: ArchivoDocumento[];
  historial: EventoDocumento[];
  /** Se está guardando la primera consulta a la fuente externa: volver a pedir en unos segundos. */
  actualizando?: boolean;
};

export function obtenerDocumentacion(id: number): Promise<Documentacion> {
  return call(`${BASE}/${id}/documentacion`, undefined, 'No pudimos cargar la documentación.');
}

/** `formData` lleva el PDF en el campo `file`. */
export function subirArchivoDocumento(id: number, tipo: TipoArchivo, formData: FormData): Promise<ArchivoDocumento> {
  return call(`${BASE}/${id}/archivos/${tipo}`, { method: 'POST', body: formData }, 'No pudimos subir el PDF.');
}

export function eliminarArchivoDocumento(id: number, tipo: TipoArchivo): Promise<void> {
  return call(`${BASE}/${id}/archivos/${tipo}`, { method: 'DELETE' }, 'No pudimos eliminar el archivo.');
}

/** Enlace de un solo uso: el visor de PDF del teléfono no lleva la sesión. */
export function enlaceArchivoDocumento(id: number, tipo: TipoArchivo): Promise<{ url: string }> {
  return call(`${BASE}/${id}/archivos/${tipo}/url`, undefined, 'No pudimos abrir el documento.');
}

// ------------------------------------------------------------------ dueño verificado y papeles de una automotora

export type PapelesAutomotora = {
  obligatorios: boolean;
  listos: boolean;
  subidosAt: string | null;
  /** Del certificado opcional, que suma el sello al aviso. "YYYY-MM-DD". */
  certificadoFecha: string | null;
  /** El texto que acepta al marcar la casilla. */
  declaracion: string;
};
/** Lo que usa la web de `GarageDuenoService.EstadoDTO`. `papeles` viene solo para una automotora aprobada. */
export type EstadoDueno = { verificado: boolean; exento: boolean; enRevision: boolean; papeles?: PapelesAutomotora | null };

export function obtenerDueno(id: number): Promise<EstadoDueno> {
  return call(`${BASE}/${id}/dueno`, undefined, 'No pudimos revisar los papeles del auto.');
}

/** `formData` lleva el archivo en `padron` (foto o PDF) y `declara` en true. */
export function subirPapeles(id: number, formData: FormData): Promise<EstadoDueno> {
  return call(`${BASE}/${id}/papeles`, { method: 'POST', body: formData }, 'No pudimos guardar el padrón.');
}

/** `formData` lleva el PDF original en `certificado`. */
export function subirCertificadoAuto(id: number, formData: FormData): Promise<EstadoDueno> {
  return call(`${BASE}/${id}/dueno`, { method: 'POST', body: formData }, 'No pudimos revisar el certificado.');
}

// ------------------------------------------------------------------ traspaso (venta)

export type TraspasoCreado = { codigo: string; expiraAt: string };
export type TraspasoEstado = { pendiente: boolean; expiraAt: string | null };

export function crearTraspaso(id: number): Promise<TraspasoCreado> {
  return call(`${BASE}/${id}/traspaso`, { method: 'POST' }, 'No pudimos generar el código.');
}

export function estadoTraspaso(id: number): Promise<TraspasoEstado> {
  return call(`${BASE}/${id}/traspaso`, undefined, 'No pudimos revisar el traspaso.');
}

export function cancelarTraspaso(id: number): Promise<void> {
  return call(`${BASE}/${id}/traspaso`, { method: 'DELETE' }, 'No pudimos anular el código.');
}

/** Quien canjea el código deja una solicitud: el vehículo llega a su Garage cuando el vendedor la acepta. */
export type TraspasoSolicitado = {
  solicitado: boolean;
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
};

export function recibirTraspaso(patente: string, codigo: string): Promise<TraspasoSolicitado> {
  return call('v1/garage/traspasos/recibir', json('POST', { patente, codigo }), 'No pudimos enviar la solicitud.');
}

/** Una solicitud de recibir uno de mis vehículos (la hizo quien ingresó el código o escaneó el QR). */
export type SolicitudTraspaso = {
  id: number;
  nombre: string;
  tipo: string;
  imagenUrl: string | null;
  vehiculoId: number;
  patente: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  carroceria: string | null;
  color: string | null;
  vehiculoImagenUrl: string | null;
  fecha: string;
  expiraAt: string;
  respondidaAt: string | null;
  estado: 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'VENCIDA';
};

export function listarSolicitudesTraspaso(): Promise<SolicitudTraspaso[]> {
  return call('v1/garage/traspasos/solicitudes', undefined, 'No pudimos cargar las solicitudes.');
}

export function aceptarSolicitudTraspaso(id: number): Promise<SolicitudTraspaso> {
  return call(`v1/garage/traspasos/solicitudes/${id}/aceptar`, { method: 'POST' }, 'No pudimos aceptar la solicitud.');
}

export function rechazarSolicitudTraspaso(id: number): Promise<SolicitudTraspaso> {
  return call(`v1/garage/traspasos/solicitudes/${id}/rechazar`, { method: 'POST' }, 'No pudimos rechazar la solicitud.');
}

/**
 * Enlace que lleva el QR de la entrega: la cámara del teléfono lo abre en "Recibir un auto" con la patente y el código ya
 * puestos. El comprador igual toca el botón: el código vale una vez y la entrega la acepta el vendedor.
 */
export function enlaceTraspaso(patente: string, codigo: string): string {
  const limpio = (texto: string) => encodeURIComponent(texto.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  return `${window.location.origin}/garage/recibir?patente=${limpio(patente)}&codigo=${limpio(codigo)}`;
}

/** Lo que trae el QR (o el enlace) de una entrega: la patente y el código. Null si no es de una entrega. */
export function leerEnlaceTraspaso(texto: string): { patente: string; codigo: string } | null {
  const m = /garage\/recibir\?(.*)$/i.exec((texto || '').trim());
  if (!m) return null;
  const valor = (nombre: string) => {
    const par = m[1].split('&').find((p) => p.toLowerCase().startsWith(`${nombre}=`));
    try {
      return par ? decodeURIComponent(par.slice(nombre.length + 1)).toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
    } catch {
      return '';
    }
  };
  const patente = valor('patente');
  const codigo = valor('codigo');
  return patente && codigo.length === 10 ? { patente, codigo } : null;
}

/** Una sección del informe externo (recall, multas, revisiones...). `simulado` es un dato de ejemplo, no real. */
export type SeccionInformeExterno = {
  seccion: string;
  planMinimo: 'BASICO' | 'MEDIO' | 'AVANZADO';
  estado: 'OK' | 'SIN_DATOS' | 'PENDIENTE' | 'BLOQUEADO' | 'NO_DISPONIBLE';
  simulado: boolean;
  consultadoAt: string | null;
  datos: unknown;
};

export type MiInforme = { plan: string; secciones: SeccionInformeExterno[]; filas: FilaInforme[] };

/** Lo ya consultado del auto propio, redactado. No consulta a ningún proveedor. */
export function obtenerMiInforme(id: number): Promise<MiInforme> {
  return call(`${BASE}/${id}/informe-externo`, undefined, 'No pudimos cargar el informe del vehículo.');
}

/**
 * Pide una sección del informe externo. Si está vencida o nunca se pidió, el servidor la consulta al proveedor y la
 * guarda (la primera vez puede tardar hasta unos 40 segundos): después el recall sale en la documentación y en la ficha.
 */
export function obtenerInformeExterno(id: number, seccion: string): Promise<SeccionInformeExterno> {
  return call(`${BASE}/${id}/informe-externo/${seccion}`, undefined, 'No pudimos consultar el informe del vehículo.');
}

// ------------------------------------------------------------------ diagnósticos del taller

export type EstadoPieza = 'PENDIENTE' | 'EN_CARRO' | 'COMPRADO' | 'NO_ENCONTRADO' | 'LO_TENGO';
export type EstadoDiagnostico = 'ABIERTO' | 'PIEZAS_LISTAS' | 'ARREGLO_AGENDADO' | 'CERRADO';

export type DiagnosticoItem = {
  id: number;
  mantencionCodigo: string | null;
  subcategoriaId: number | null;
  categoriaId: number | null;
  subcategoriaNombre: string | null;
  categoriaNombre: string | null;
  subcategoriaIds: number[];
  nombre: string;
  cantidad: number;
  nota: string | null;
  estado: EstadoPieza;
  productoId: number | null;
  pedidoId: number | null;
};

/** Lo que encontró el taller en una visita y los repuestos que pidió comprar. */
export type Diagnostico = {
  id: number;
  citaId: number;
  tallerId: number;
  tallerNombre: string | null;
  fecha: string | null;
  patente: string | null;
  vehiculo: string | null;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  version: string | null;
  vehiculoCatalogoId: number | null;
  diagnostico: string;
  observaciones: string | null;
  estado: EstadoDiagnostico;
  total: number;
  listos: number;
  citaArregloId: number | null;
  esCliente: boolean;
  items: DiagnosticoItem[];
};

/** Mis diagnósticos sin cerrar; con `patente`, solo los de ese auto. */
export function listarDiagnosticos(patente?: string): Promise<Diagnostico[]> {
  return call(`v1/diagnosticos/mios${patente ? `?patente=${encodeURIComponent(patente)}` : ''}`, undefined, 'No pudimos cargar tus diagnósticos.');
}

export function obtenerDiagnostico(id: number): Promise<Diagnostico> {
  return call(`v1/diagnosticos/${id}`, undefined, 'No pudimos cargar el diagnóstico.');
}

/** `VINCULAR` une a la pieza el producto que se eligió para ella (lo que se agregó al carro), como en la app. */
export function actualizarPieza(id: number, itemId: number, accion: 'NO_ENCONTRADO' | 'LO_TENGO' | 'REABRIR' | 'VINCULAR', productoId: number | null = null): Promise<Diagnostico> {
  return call(`v1/diagnosticos/${id}/items/${itemId}`, json('PUT', { accion, productoId }), 'No pudimos actualizar el repuesto.');
}

/** La dirección del taller del diagnóstico, para mandarle ahí los repuestos (solo el cliente). Igual que en la app. */
export type EntregaTaller = { tallerId: number; tallerNombre: string; calleYNumero: string; comunaId: number; comunaNombre: string };

export function obtenerEntregaTaller(id: number): Promise<EntregaTaller> {
  return call(`v1/diagnosticos/${id}/entrega-taller`, undefined, 'No pudimos obtener la dirección del taller.');
}
