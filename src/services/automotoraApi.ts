import { apiRequest } from './appApi';
import type { EstadoVenta, ModalidadVenta, OfertaBandeja, PreguntaBandeja } from './ventasApi';

/** Cuenta de automotora (backend `/v1/automotoras/me`): una cuenta de comprador con su expediente acreditado. */

export type EstadoAutomotora = 'SIN_SOLICITUD' | 'PENDIENTE' | 'POR_CORREGIR' | 'APROBADO' | 'RECHAZADO' | 'SUSPENDIDO';

export type Automotora = {
  id: number;
  usuarioId: number;
  email: string | null;
  nombreFantasia: string;
  razonSocial: string | null;
  rutEmpresa: string | null;
  giro: string | null;
  responsable: string | null;
  regionId: number | null;
  region: string | null;
  comunaId: number | null;
  comuna: string | null;
  direccion: string | null;
  telefono: string | null;
  logoUrl: string | null;
  documentoIdentidadNombre: string | null;
  inicioActividadesNombre: string | null;
  patenteMunicipalNombre: string | null;
  estado: EstadoAutomotora;
  notasRevision: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  avisosActivos: number;
};

export type FormularioAutomotora = {
  nombreFantasia: string;
  razonSocial: string;
  rutEmpresa: string;
  giro: string;
  responsable: string;
  regionId: number;
  comunaId: number;
  direccion: string;
  telefono: string;
  logoUrl?: string | null;
};

export type DocumentoAutomotora = 'identidad' | 'inicioActividades' | 'patenteMunicipal';
async function leerError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string } | null;
    return body?.message || fallback;
  } catch {
    return fallback;
  }
}

/** La automotora de la cuenta, o null si la cuenta no es de automotora (el servidor responde vacío). */
export async function miAutomotora(): Promise<Automotora | null> {
  const response = await apiRequest('v1/automotoras/me', undefined, { suppressFriendlyError: true });
  if (!response.ok) throw new Error(await leerError(response, 'No pudimos cargar tu automotora.'));
  const texto = await response.text();
  return texto.trim() ? (JSON.parse(texto) as Automotora) : null;
}

/** Envía el expediente: datos en "data" y los tres documentos (los que no cambian pueden omitirse al corregir). */
export async function enviarAutomotora(
  form: FormularioAutomotora,
  archivos: Partial<Record<DocumentoAutomotora, File | null>>,
): Promise<Automotora> {
  const data = new FormData();
  data.append('data', JSON.stringify(form));
  for (const [campo, archivo] of Object.entries(archivos) as [DocumentoAutomotora, File | null][]) {
    if (archivo) data.append(campo, archivo, archivo.name);
  }
  const response = await apiRequest('v1/automotoras/me', { method: 'POST', body: data }, { suppressFriendlyError: true });
  if (!response.ok) throw new Error(await leerError(response, 'No pudimos enviar la solicitud de tu automotora.'));
  return (await response.json()) as Automotora;
}

// ------------------------------------------------------------------ panel de la automotora

/** Lo que le falta atender. `comoInteresado`: mensajes sin leer en chats que ella abrió por vehículos de otros. */
export type PendientesAutomotora = { preguntas: number; ofertas: number; mensajes: number; comoInteresado: number };

/** Liviano: para refrescar la sesión y el contador de la Bandeja. */
export type EstadoDeAutomotora = {
  id: number;
  nombreFantasia: string;
  logoUrl: string | null;
  estado: EstadoAutomotora;
  pendientes: PendientesAutomotora;
};

/** El aviso de un vehículo de la flota con cómo le va. */
export type AvisoFlota = {
  id: number;
  estado: EstadoVenta;
  /** null: no publica precio y solo recibe ofertas. */
  precio: number | null;
  modalidad: ModalidadVenta;
  publicadoEn: string;
  vendidoEn: string | null;
  diasPublicado: number;
  vistas: number;
  vistas7d: number;
  favoritos: number;
  preguntasSinResponder: number;
  ofertasActivas: number;
  mejorOferta: number | null;
  mensajesSinLeer: number;
  /** false: el aviso usa la imagen referencial del Garage. */
  fotosPropias: boolean;
  /** Mensajes que le escribieron los interesados (no solo los sin leer). Falta con un servidor anterior. */
  mensajes?: number;
  /** Ofertas recibidas, menos las retiradas (`ofertasActivas`: las que esperan respuesta). Falta con un servidor anterior. */
  ofertasRecibidas?: number;
};

/** Un vehículo de la flota. `aviso` null: sin publicar. `enGarage` false: se vendió y ya salió del Garage. */
export type AutoFlota = {
  garageVehiculoId: number;
  enGarage: boolean;
  titulo: string;
  patente: string | null;
  anio: number | null;
  km: number | null;
  imagenUrl: string | null;
  carroceria: string | null;
  color: string | null;
  version: string | null;
  combustible: string | null;
  /** El del aviso; null sin publicar. */
  motor: string | null;
  /** Salud del Garage, de 0 a 100; null sin mantenciones registradas o si ya salió del Garage. */
  saludPuntaje: number | null;
  aviso: AvisoFlota | null;
};

export type PanelDeAutomotora = {
  cuenta: {
    id: number;
    usuarioId: number;
    nombreFantasia: string;
    logoUrl: string | null;
    estado: EstadoAutomotora;
    notasRevision: string | null;
    /** Por qué aún no puede publicar; sin valor, puede. */
    bloqueo: string | null;
  };
  cupos: { vehiculos: number; vehiculosMax: number | null; avisos: number; avisosMax: number | null };
  conteos: { sinPublicar: number; publicados: number; pausados: number; vendidos: number };
  totales: {
    vistas: number;
    vistas7d: number;
    /** Las de los últimos 30 días, hoy incluido. */
    vistas30d: number;
    favoritos: number;
    preguntasSinResponder: number;
    ofertasPorResponder: number;
    mensajesSinLeer: number;
    /** Mensajes que le escribieron los interesados en sus avisos vivos. Falta con un servidor anterior. */
    mensajes?: number;
    /** Ofertas recibidas en sus avisos vivos, menos las retiradas. Falta con un servidor anterior. */
    ofertasRecibidas?: number;
  };
  flota: AutoFlota[];
};

async function leer<T>(path: string, fallback: string): Promise<T> {
  const response = await apiRequest(path, undefined, { suppressFriendlyError: true });
  if (!response.ok) throw new Error(await leerError(response, fallback));
  return (await response.json()) as T;
}

/** null si la cuenta no es de automotora (el servidor responde vacío). */
export async function estadoDeAutomotora(): Promise<EstadoDeAutomotora | null> {
  const response = await apiRequest('v1/automotoras/me/estado', undefined, { suppressFriendlyError: true });
  if (!response.ok) throw new Error(await leerError(response, 'No pudimos cargar tu automotora.'));
  const texto = await response.text();
  return texto.trim() ? (JSON.parse(texto) as EstadoDeAutomotora) : null;
}

export const panelDeAutomotora = () => leer<PanelDeAutomotora>('v1/automotoras/me/panel', 'No pudimos cargar tu panel.');

const conAviso = (ventaId?: number | null) => (ventaId ? `?ventaId=${ventaId}` : '');

/** Lo que preguntaron en sus avisos; primero lo que falta responder. */
export const preguntasDeAutomotora = (ventaId?: number | null) =>
  leer<PreguntaBandeja[]>(`v1/automotoras/me/bandeja/preguntas${conAviso(ventaId)}`, 'No pudimos cargar las preguntas.');

/** Las ofertas de sus avisos; primero las que esperan respuesta. */
export const ofertasDeAutomotora = (ventaId?: number | null) =>
  leer<OfertaBandeja[]>(`v1/automotoras/me/bandeja/ofertas${conAviso(ventaId)}`, 'No pudimos cargar las ofertas.');
