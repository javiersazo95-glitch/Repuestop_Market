import { apiRequest } from './appApi';
import type { Autor } from './comunidadApi';
import type { Consulta } from './garageApi';

/** Venta de vehículos de la Comunidad (backend `/v1/comunidad/ventas`). */

export type TipoVendedor = 'PARTICULAR' | 'AUTOMOTORA';
/** Qué vendedores trae el listado: todos mezclados o solo un tipo. */
export type TipoListado = TipoVendedor | 'TODOS';
export type ModalidadVenta = 'FIJO' | 'OFERTAS';
export type OrdenVenta = 'recientes' | 'precio_asc' | 'precio_desc' | 'km_asc' | 'anio_desc';
export type EstadoVenta = 'ACTIVO' | 'PAUSADO' | 'VENDIDO';
export type PosicionPrecio = 'BAJO' | 'EN_RANGO' | 'SOBRE';
/** Qué puede hacer quien mira con el historial completo del Garage. */
export type AccesoVenta = 'PROPIO' | 'ABIERTO' | 'CON_PERMISO' | 'EN_REVISION' | 'RECHAZADA' | 'CERRADO' | 'NO_DISPONIBLE';

/** El precio contra la referencia (regla del servidor). `posicion` va null en el formulario (aún no hay precio). */
export type ValorVenta = {
  sugerido: number | null;
  minimo: number | null;
  maximo: number | null;
  fuente: 'MERCADO' | 'COMUNIDAD' | null;
  comparables: number | null;
  posicion: PosicionPrecio | null;
  diferenciaPct: number | null;
  /** Lo que pagaría una automotora: solo para el dueño. */
  retoma: number | null;
  actualizadoEl: string | null;
};

/** Lo que la tarjeta del listado muestra de un vistazo. */
export type SelloVenta = {
  posicion: PosicionPrecio | null;
  diferenciaPct: number | null;
  salud: number | null;
  arreglos: number;
  verificadosTaller: number;
};

export type HitoVenta = { tipo: 'MANTENCION' | 'REPARACION'; fecha: string; km: number | null; verificado: boolean; piezas: string[] };

export type UsoVenta = {
  uso: string | null;
  mantencionEn: string | null;
  comprobantes: string | null;
  garantia: string | null;
  llaves: string | null;
  estacionamiento: string | null;
  choques: string | null;
  modificaciones: boolean;
};

/** El resumen mecánico del Garage que ve cualquier cuenta con sesión. Nada legal. */
export type MecanicaVenta = {
  salud: number | null;
  km: number | null;
  kmFuente: 'USUARIO' | 'REVISION_TECNICA' | 'TALLER' | 'FALLA' | null;
  kmFecha: string | null;
  mantenciones: number;
  reparaciones: number;
  verificadosTaller: number;
  talleres: number;
  ultimaMantencion: string | null;
  ultimaMantencionKm: number | null;
  piezasAlDia: number;
  piezasPronto: number;
  piezasPorAtender: number;
  piezasSinDato: number;
  linea: HitoVenta[];
  uso: UsoVenta | null;
  /** Motor, transmisión, frenos, suspensión y electrónica según sus piezas (servidores antiguos no lo mandan). */
  sistemas?: SistemaVenta[];
};

export type EstadoSistema = 'AL_DIA' | 'PRONTO' | 'POR_ATENDER' | 'SIN_DATO';
export type SistemaVenta = { clave: string; nombre: string; estado: EstadoSistema };

export type InformeLegalVenta = { estado: 'PROXIMAMENTE' | 'DISPONIBLE' | 'COMPRADO'; precio: number | null; incluye: string[] };

export type VendedorVenta = {
  tipo: TipoVendedor;
  nombre: string;
  logoUrl: string | null;
  comuna: string | null;
  verificado: boolean;
  avisosActivos: number;
};

export type ResumenVenta = {
  id: number;
  garageVehiculoId: number;
  vendedorTipo: TipoVendedor;
  vendedor: Autor;
  titulo: string;
  /** null: no publica precio y solo recibe ofertas. */
  precio: number | null;
  modalidad: ModalidadVenta;
  anio: number | null;
  km: number | null;
  combustible: string | null;
  imagenUrl: string | null;
  garageAbierto: boolean;
  informeDisponible: boolean;
  impulsado: boolean;
  favorito: boolean;
  propio: boolean;
  estado: EstadoVenta;
  creadoEn: string;
  comuna?: string | null;
  carroceria?: string | null;
  color?: string | null;
  /** La imagen es la referencial del Garage, no una foto del vendedor. */
  imagenGenerica?: boolean;
  precioAnterior?: number | null;
  sello?: SelloVenta | null;
  transmision?: string | null;
};

export type DetalleVenta = {
  resumen: ResumenVenta;
  descripcion: string | null;
  marca: string | null;
  modelo: string | null;
  version: string | null;
  color: string | null;
  carroceria: string | null;
  transmision: string | null;
  motor: string | null;
  traccion: string | null;
  equipamiento: string[];
  fotos: string[];
  ubicacion: string | null;
  contactoTelefono: string | null;
  regionId?: number | null;
  comunaId?: number | null;
  valor?: ValorVenta | null;
  mecanica?: MecanicaVenta | null;
  acceso?: AccesoVenta;
  /** A esta automotora, abrir su Garage le usaría una consulta del mes. */
  garageDescuenta?: boolean;
  informeLegal?: InformeLegalVenta | null;
  /** Fecha del certificado de anotaciones que subió la automotora; null si no lo hizo. */
  papelesRevisados?: string | null;
  vendedorInfo?: VendedorVenta | null;
  contactoEmail?: string | null;
  /** Solo avisos de automotora: se chatea con ella dentro de la app. */
  chatDisponible?: boolean;
  /** Mi conversación con la automotora, si ya la abrí. */
  conversacionId?: number | null;
  /** Mis mensajes sin leer: los de mi conversación o, si el aviso es mío, los de todo el aviso. */
  mensajesSinLeer?: number;
  /** Todo lo que GetAPI entregó del vehículo (sin patente, VIN, motor ni dueño). */
  fichaTecnica?: DatoFicha[];
};
/** Un dato de la ficha técnica: «Puertas» · «5». */
export type DatoFicha = { etiqueta: string; valor: string };

/** Cómo le va a un aviso: solo lo ve su dueño. */
export type MetricasVenta = {
  vistas: number;
  vistas7d: number;
  favoritos: number;
  diasPublicado: number;
  preguntasSinResponder: number;
  ofertasActivas: number;
  mejorOferta: number | null;
  mensajesSinLeer: number;
};

/** Chat por vehículo (todo aviso, particular o automotora). `lado`: quién mira. */
export type LadoChat = 'INTERESADO' | 'VENDEDOR';
export type ChatResumen = {
  id: number;
  ventaId: number;
  titulo: string;
  imagenUrl: string | null;
  /** null: no publica precio y solo recibe ofertas. */
  precio: number | null;
  estadoAviso: EstadoVenta | 'ELIMINADO';
  contraparte: Autor;
  ultimoTexto: string | null;
  ultimoMensajeEn: string;
  noLeidos: number;
  lado: LadoChat;
};
/** `SISTEMA`: lo escribe la app (oferta aceptada), va centrado. */
/** El vehículo que la automotora ofrece en el chat, como está hoy (precio y estado al día). */
export type VehiculoOfrecido = {
  ventaId: number;
  titulo: string;
  imagenUrl: string | null;
  /** null: no publica precio y solo recibe ofertas. */
  precio: number | null;
  estado: EstadoVenta;
  anio: number | null;
  km: number | null;
  combustible: string | null;
};
/** `VEHICULO`: la automotora ofrece otro de sus vehículos; `vehiculo` falta si el aviso ya no existe (queda el texto). */
export type ChatMensaje = {
  id: number;
  tipo: 'TEXTO' | 'SISTEMA' | 'VEHICULO';
  texto: string;
  creadoEn: string;
  propio: boolean;
  vehiculo?: VehiculoOfrecido | null;
};
/** `oferta`: la que el interesado de esta conversación hizo por el aviso (contexto del negocio); null si no ofertó. */
export type ChatDetalle = { chat: ChatResumen; mensajes: ChatMensaje[]; puedeEscribir: boolean; oferta?: OfertaRecibida | null };

export type BorradorVenta = {
  garageVehiculoId: number;
  titulo: string;
  marca: string | null;
  modelo: string | null;
  anio: number | null;
  version: string | null;
  color: string | null;
  carroceria: string | null;
  combustible: string | null;
  transmision: string | null;
  motor: string | null;
  km: number | null;
  imagenUrl: string | null;
  contactoTelefono: string | null;
  garageAbierto: boolean;
  yaPublicado: boolean;
  /** El aviso vivo de este vehículo, si ya tiene uno. */
  ventaId?: number | null;
  valor?: ValorVenta | null;
  mecanica?: MecanicaVenta | null;
  regionId?: number | null;
  comunaId?: number | null;
  avisosVivos?: number;
  /** `null`: su plan no tiene límite. */
  avisosMax?: number | null;
  vendedorTipo?: TipoVendedor;
  /** El correo del aviso publicado o, si no hay, el de la cuenta. */
  contactoEmail?: string | null;
  /** Por qué la cuenta no puede publicar (automotora sin aprobar o suspendida); sin valor, puede. */
  bloqueo?: string | null;
};

/** Publicar: bastan descripción, precio, teléfono y comuna. El Garage del vehículo queda abierto siempre (lo abre el servidor). */
export type NuevaVenta = {
  garageVehiculoId: number;
  titulo?: string;
  descripcion?: string;
  /** Sin precio solo con modalidad OFERTAS: el aviso solo recibe ofertas. */
  precio?: number;
  modalidad?: ModalidadVenta;
  traccion?: string;
  equipamiento?: string[];
  fotos?: string[];
  ubicacion?: string;
  contactoTelefono: string;
  garageAbierto?: boolean;
  km?: number;
  comunaId?: number;
  /** Opcional; vacío quita el correo del aviso. */
  contactoEmail?: string;
};

/** Editar un aviso vivo: lo que no se envía no cambia. */
/** `sinPrecio: true` quita el precio y deja el aviso recibiendo solo ofertas. */
export type EditarVenta = Partial<Omit<NuevaVenta, 'garageVehiculoId' | 'km' | 'ubicacion'>> & { sinPrecio?: boolean };

const BASE = 'v1/comunidad/ventas';

async function pedir<T>(path: string, init: RequestInit | undefined, error: string): Promise<T> {
  const response = await apiRequest(path, init, { suppressFriendlyError: true });
  if (!response.ok) {
    let mensaje = error;
    try {
      const cuerpo = await response.json();
      if (Array.isArray(cuerpo?.errors) && cuerpo.errors.length > 0) mensaje = cuerpo.errors.join('\n');
      else if (cuerpo?.message) mensaje = String(cuerpo.message);
    } catch {
      // Sin cuerpo legible: se usa el mensaje por defecto.
    }
    throw new Error(mensaje);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

/** El listado; {@code filtro} son los parámetros del filtro avanzado ya armados (ver parametrosDeFiltro). */
export const listarVentas = (p: { tipo: TipoListado; q?: string; orden?: OrdenVenta; pagina?: number; filtro?: string }) =>
  pedir<{ items: ResumenVenta[]; hayMas: boolean }>(
    `${BASE}?tipo=${p.tipo}&q=${encodeURIComponent(p.q ?? '')}&orden=${p.orden ?? 'recientes'}&pagina=${p.pagina ?? 0}${p.filtro ? `&${p.filtro}` : ''}`,
    undefined,
    'No pudimos cargar los vehículos a la venta.',
  );

/** Una opción del filtro con cuántos avisos activos la tienen. `valor` es lo que se envía al filtrar. */
export type OpcionFiltroVenta = { valor: string; etiqueta: string; cantidad: number };

/** Lo publicado en la pestaña (y región): el filtro solo ofrece lo que devuelve avisos. */
export type OpcionesVentas = {
  total: number;
  marcas: OpcionFiltroVenta[];
  modelos: OpcionFiltroVenta[];
  carrocerias: OpcionFiltroVenta[];
  combustibles: OpcionFiltroVenta[];
  transmisiones: OpcionFiltroVenta[];
  tracciones: OpcionFiltroVenta[];
  colores: OpcionFiltroVenta[];
  comunas: OpcionFiltroVenta[];
  precioMin: number | null;
  precioMax: number | null;
  anioMin: number | null;
  anioMax: number | null;
  kmMax: number | null;
  /** Automotoras aprobadas que publican (valor = su dueño), para elegir algunas; no viene en Particulares. */
  automotoras?: OpcionFiltroVenta[];
};

export const opcionesVentas = (p: { tipo: TipoListado; regionId?: string; marca?: string }) =>
  pedir<OpcionesVentas>(
    `${BASE}/opciones?tipo=${p.tipo}${p.regionId ? `&regionId=${p.regionId}` : ''}${p.marca ? `&marca=${encodeURIComponent(p.marca)}` : ''}`,
    undefined,
    'No pudimos cargar los filtros.',
  );

export const obtenerVenta = (id: number) => pedir<DetalleVenta>(`${BASE}/${id}`, undefined, 'No pudimos abrir el aviso.');

export const misVentas = () => pedir<ResumenVenta[]>(`${BASE}/mias`, undefined, 'No pudimos cargar tus avisos.');
/** Los autos que guardé (avisos activos), en una sola llamada. */
export const autosGuardados = () => pedir<ResumenVenta[]>(`${BASE}/favoritas`, undefined, 'No pudimos cargar tus autos guardados.');

/** Estado de un vehículo de la flota de una automotora, como lo ve cualquiera en su perfil. */
export type EstadoFlotaPublica = 'PUBLICADO' | 'VENDIDO' | 'SIN_PUBLICAR';
/** Un vehículo de la flota en el perfil de una automotora; `aviso` es null si está sin publicar (no hay ficha que abrir). */
export type AutoFlotaPublica = {
  estado: EstadoFlotaPublica;
  aviso: ResumenVenta | null;
  titulo: string;
  anio: number | null;
  km: number | null;
  combustible: string | null;
  transmision: string | null;
  imagenUrl: string | null;
  imagenGenerica: boolean;
  carroceria: string | null;
  color: string | null;
};

/** La flota de una automotora en su perfil: publicados, vendidos y sin publicar. */
export const flotaDeAutomotora = (usuarioId: number) =>
  pedir<AutoFlotaPublica[]>(`${BASE}/automotoras/${usuarioId}/flota`, undefined, 'No pudimos cargar su flota.');

export const ventasDeUsuario = (usuarioId: number) =>
  pedir<ResumenVenta[]>(`${BASE}/usuarios/${usuarioId}`, undefined, 'No pudimos cargar sus vehículos a la venta.');

export const borradorDeVenta = (garageVehiculoId: number) =>
  pedir<BorradorVenta>(`${BASE}/borrador/${garageVehiculoId}`, undefined, 'No pudimos leer los datos del vehículo.');

export const publicarVenta = (venta: NuevaVenta) => pedir<DetalleVenta>(BASE, json('POST', venta), 'No pudimos publicar el aviso.');

export const editarVenta = (id: number, cambios: EditarVenta) =>
  pedir<DetalleVenta>(`${BASE}/${id}`, json('PUT', cambios), 'No pudimos guardar los cambios.');

export const cambiarEstadoVenta = (id: number, estado: EstadoVenta) =>
  pedir<DetalleVenta>(`${BASE}/${id}/estado`, json('PUT', { estado }), 'No pudimos cambiar el aviso.');

export const eliminarVenta = (id: number) => pedir<void>(`${BASE}/${id}`, { method: 'DELETE' }, 'No pudimos eliminar el aviso.');

export const marcarFavoritoVenta = (id: number, marcar: boolean) =>
  pedir<void>(`${BASE}/${id}/favorito`, { method: marcar ? 'PUT' : 'DELETE', body: marcar ? JSON.stringify({}) : undefined }, 'No pudimos guardar el favorito.');

/** El informe: la ficha del Garage si está abierto (o hay permiso); si no, lo general y el estado de mi solicitud. */
export const informeDeVenta = (id: number) =>
  pedir<Consulta>(`${BASE}/${id}/garage`, undefined, 'No pudimos abrir el informe.');

/** Pide acceso a un Garage cerrado: al dueño le llega un aviso en la app y un correo. */
export const pedirAccesoInforme = (id: number) =>
  pedir<{ solicitado: boolean }>(`${BASE}/${id}/garage/solicitud`, json('POST', {}), 'No pudimos enviar la solicitud.');

/** ACEPTADA y RECHAZADA: el dueño del aviso (particular o automotora) ya respondió la oferta. */
export type EstadoOferta = 'ACTIVA' | 'ACEPTADA' | 'RECHAZADA';
/**
 * El vehículo que quien oferta adjuntó como ficha (de su Garage). `ventaId` si además lo tiene publicado: se abre su
 * aviso; si no, el dueño del aviso abre su ficha del Garage desde la oferta.
 */
export type VehiculoAdjunto = {
  garageVehiculoId: number;
  ventaId: number | null;
  titulo: string;
  anio: number | null;
  km: number | null;
  combustible: string | null;
  imagenUrl: string | null;
  precio: number | null;
};
export type MiOferta = {
  monto: number;
  mensaje: string | null;
  actualizadaEn: string;
  estado?: EstadoOferta;
  /** Nota de quien vende al aceptar o rechazar. */
  respuesta?: string | null;
  conversacionId?: number | null;
  vehiculo?: VehiculoAdjunto | null;
};
export type OfertaRecibida = {
  id: number;
  ofertante: Autor;
  monto: number;
  mensaje: string | null;
  actualizadaEn: string;
  estado?: EstadoOferta;
  respuesta?: string | null;
  vehiculo?: VehiculoAdjunto | null;
};
/** Una oferta que hice, con el aviso al que va. */
export type OfertaEnviada = {
  ventaId: number;
  titulo: string;
  imagenUrl: string | null;
  /** null: no publica precio y solo recibe ofertas. */
  precio: number | null;
  vendedorTipo: TipoVendedor;
  estadoAviso: EstadoVenta;
  monto: number;
  estado: EstadoOferta;
  respuesta: string | null;
  conversacionId: number | null;
  actualizadaEn: string;
  vehiculo?: VehiculoAdjunto | null;
  /** Quién vende: la automotora con su logo o la persona con su foto. */
  vendedor?: Autor | null;
};
/** El aviso al que pertenece algo de la bandeja de quien vende. */
export type AvisoMini = { id: number; titulo: string; imagenUrl: string | null; precio: number | null; estado: EstadoVenta };
export type OfertaBandeja = { oferta: OfertaRecibida; aviso: AvisoMini };

/** Mi oferta en el aviso (la de nadie más); null si no hice. */
export const miOfertaDeVenta = async (id: number) =>
  (await pedir<{ oferta: MiOferta | null }>(`${BASE}/${id}/oferta`, undefined, 'No pudimos cargar tu oferta.')).oferta;

/** `garageVehiculoId`: uno de mis vehículos adjunto como ficha (null lo quita). */
export const ofertarPorVenta = (id: number, monto: number, mensaje?: string, garageVehiculoId?: number | null) =>
  pedir<MiOferta>(
    `${BASE}/${id}/oferta`,
    json('PUT', { monto, mensaje: mensaje || null, garageVehiculoId: garageVehiculoId ?? null }),
    'No pudimos enviar tu oferta.',
  );

/** Las ofertas de todos mis avisos (particular o automotora); primero las que esperan respuesta. */
export const ofertasDeMisAvisos = () =>
  pedir<OfertaBandeja[]>(`${BASE}/ofertas/recibidas`, undefined, 'No pudimos cargar las ofertas.');

/** La ficha del Garage del vehículo adjunto a una oferta (sin lo legal): la abre el dueño del aviso. */
export const fichaDeOferta = (ofertaId: number) =>
  pedir<Consulta>(`${BASE}/ofertas/${ofertaId}/vehiculo`, undefined, 'No pudimos abrir la ficha del vehículo.');

export const retirarOfertaDeVenta = (id: number) =>
  pedir<void>(`${BASE}/${id}/oferta`, { method: 'DELETE' }, 'No pudimos retirar tu oferta.');

/** Solo el dueño del aviso. */
export const ofertasRecibidasDeVenta = (id: number) =>
  pedir<OfertaRecibida[]>(`${BASE}/${id}/ofertas`, undefined, 'No pudimos cargar las ofertas.');

/** En avisos de automotora el comentario es una pregunta: `respuesta` es lo que contestó el vendedor. */
export type ComentarioVenta = {
  id: number;
  autor: Autor;
  texto: string;
  creadoEn: string;
  propio: boolean;
  respuesta?: string | null;
  respondidoEn?: string | null;
  /** Quien mira es la automotora dueña del aviso. */
  puedeResponder?: boolean;
};
export type PreguntaBandeja = { pregunta: ComentarioVenta; aviso: AvisoMini };
export type ComentarioDePerfil = {
  id: number;
  donde: 'DISCUSION' | 'VENTA';
  publicacionId: number | null;
  ventaId: number | null;
  titulo: string | null;
  texto: string;
  creadoEn: string;
};

export const comentariosDeVenta = (id: number) =>
  pedir<ComentarioVenta[]>(`${BASE}/${id}/comentarios`, undefined, 'No pudimos cargar los comentarios.');

export const comentarVenta = (id: number, perfil: string, texto: string) =>
  pedir<ComentarioVenta>(`${BASE}/${id}/comentarios`, json('POST', { perfil, texto }), 'No pudimos enviar tu comentario.');

export const eliminarComentarioDeVenta = (comentarioId: number) =>
  pedir<void>(`${BASE}/comentarios/${comentarioId}`, { method: 'DELETE' }, 'No pudimos eliminar el comentario.');

export const comentariosDeUsuarioEnComunidad = (usuarioId: number) =>
  pedir<ComentarioDePerfil[]>(`${BASE}/usuarios/${usuarioId}/comentarios`, undefined, 'No pudimos cargar sus comentarios.');

// ------------------------------------------------------------------ automotoras: visualizaciones, respuestas, ofertas y chat

/** Cuenta una visualización del aviso. Nunca interrumpe: si falla, no pasa nada. */
export const registrarVisitaDeVenta = (id: number) =>
  pedir<void>(`${BASE}/${id}/visita`, { method: 'POST' }, '').catch(() => undefined);

/** Solo el dueño del aviso. */
export const metricasDeVenta = (id: number) =>
  pedir<MetricasVenta>(`${BASE}/${id}/metricas`, undefined, 'No pudimos cargar el rendimiento del aviso.');

/** Solo la automotora dueña del aviso: responde en público una pregunta. */
export const responderComentarioDeVenta = (comentarioId: number, texto: string) =>
  pedir<ComentarioVenta>(`${BASE}/comentarios/${comentarioId}/respuesta`, json('PUT', { texto }), 'No pudimos publicar tu respuesta.');

export const quitarRespuestaDeVenta = (comentarioId: number) =>
  pedir<ComentarioVenta>(`${BASE}/comentarios/${comentarioId}/respuesta`, { method: 'DELETE' }, 'No pudimos quitar la respuesta.');

/** Solo la automotora dueña del aviso: acepta o rechaza una oferta que espera respuesta. */
export const decidirOfertaDeVenta = (ofertaId: number, decision: 'ACEPTADA' | 'RECHAZADA', respuesta?: string) =>
  pedir<OfertaRecibida>(`${BASE}/ofertas/${ofertaId}/decision`, json('PUT', { decision, respuesta: respuesta || null }), 'No pudimos registrar tu decisión.');

/** Las ofertas que hice, con su aviso y lo que me respondieron. */
export const misOfertasEnviadas = () => pedir<OfertaEnviada[]>(`${BASE}/ofertas/mias`, undefined, 'No pudimos cargar tus ofertas.');

/** Abre o retoma mi conversación con la automotora de este aviso. */
export const abrirChatDeVenta = (id: number) => pedir<ChatDetalle>(`${BASE}/${id}/chat`, { method: 'POST' }, 'No pudimos abrir el chat.');

export const chatsDeVenta = (lado: LadoChat, ventaId?: number | null) =>
  pedir<ChatResumen[]>(`${BASE}/chats?lado=${lado}${ventaId ? `&ventaId=${ventaId}` : ''}`, undefined, 'No pudimos cargar tus chats.');

/** Los mensajes; leerlos deja en cero mis pendientes de esa conversación. */
export const leerChatDeVenta = (conversacionId: number) =>
  pedir<ChatDetalle>(`${BASE}/chats/${conversacionId}`, undefined, 'No pudimos cargar la conversación.');

export const enviarMensajeDeVenta = (conversacionId: number, texto: string) =>
  pedir<ChatMensaje>(`${BASE}/chats/${conversacionId}/mensajes`, json('POST', { texto }), 'No pudimos enviar tu mensaje.');

/** La automotora ofrece en el chat otro de sus vehículos publicados: el interesado lo ve como tarjeta con su ficha. */
export const ofrecerVehiculoEnChat = (conversacionId: number, ventaId: number) =>
  pedir<ChatMensaje>(`${BASE}/chats/${conversacionId}/vehiculo`, json('POST', { ventaId }), 'No pudimos ofrecer el vehículo.');

/** Mensajes sin leer en los chats que abrí como interesado. */
export const chatsDeVentaPendientes = async () =>
  (await pedir<{ mensajes: number }>(`${BASE}/chats/pendientes`, undefined, 'No pudimos cargar tus chats.')).mensajes;
