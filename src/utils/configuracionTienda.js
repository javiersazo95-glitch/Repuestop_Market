import { Bell, CarFront, CreditCard, FolderOpen, Heart, Lock, Share2, Sparkles, Truck } from 'lucide-react';
import { getShippingMethodDefs, parseShippingSelections } from '../data/shippingMethods';
import { SELLER_SETTINGS } from '../data/sellerSettings';
import { PERMISO_DE_VISTA, SE_ENTRA_IGUAL } from './permisosTienda';
import { SOCIAL_NETWORKS, socialLinksFromVerification } from './socialLinks';

/** Las funciones de «Configuración» de la tienda. Cada `id` es también su dirección: `/perfil/<id>`. */
export const FUNCIONES = [
  { id: 'tienda_asistente', titulo: 'Que Repuestín te recomiende', Icono: Sparkles, tono: '#6B4EFF' },
  { id: 'tienda_redes', titulo: 'Redes sociales', Icono: Share2, tono: '#be185d' },
  { id: 'tienda_documentos', titulo: 'Documentos', Icono: FolderOpen, tono: '#475569' },
  { id: 'tienda_envios', titulo: 'Métodos de envío', Icono: Truck, tono: '#0e7a4b' },
  { id: 'tienda_bancarios', titulo: 'Datos bancarios', Icono: CreditCard, tono: '#0F4EC2' },
  { id: 'tienda_marcas', titulo: 'Marcas especialistas', Icono: CarFront, tono: '#b45309' },
  { id: 'notificaciones', titulo: 'Notificaciones', Icono: Bell, tono: '#0284c7' },
  { id: 'cambiar_clave', titulo: 'Cambiar contraseña', Icono: Lock, tono: '#0e7490' },
  { id: 'favoritos', titulo: 'Favoritos', Icono: Heart, tono: '#d6161d' },
].map((funcion) => ({ ...funcion, permiso: PERMISO_DE_VISTA[funcion.id], detalle: SELLER_SETTINGS[funcion.id]?.subtitle }));

/** El tablero o una de sus funciones: para la tienda son un mismo lugar. */
export const esConfiguracion = (id) => id === 'configuracion' || FUNCIONES.some((funcion) => funcion.id === id);

/** Lo necesario para vender: cuenta en el avance. Las redes son un extra; los avisos, la contraseña y los favoritos no se «completan». */
const NECESARIAS = ['tienda_documentos', 'tienda_bancarios', 'tienda_envios', 'tienda_asistente', 'tienda_marcas'];

const contar = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const CARGANDO = { estado: 'neutro', dato: '…' };

function documentos({ verificacion, certificado }) {
  const revision = String(verificacion?.reviewStatus || '');
  if (revision === 'NEEDS_CORRECTION' || revision === 'REJECTED') return { estado: 'falta', dato: 'Por corregir', motivo: 'corregir' };
  if (certificado && (certificado.debeSubir || certificado.ultimo?.estado === 'RECHAZADO')) return { estado: 'falta', dato: 'Sube tu certificado', motivo: 'certificado' };
  if (revision === 'APPROVED') return { estado: 'listo', dato: 'Tienda verificada' };
  if (revision === 'PENDING') return { estado: 'neutro', dato: 'En revisión' };
  return { estado: 'neutro', dato: 'Ver mis documentos' };
}

function envios(tienda) {
  if (!tienda) return CARGANDO;
  const elegidos = parseShippingSelections(tienda.shippingMethods);
  const activos = getShippingMethodDefs().filter((def) => elegidos[def.id]?.enabled);
  if (!activos.length) return String(tienda.shippingMethods || '').trim() ? { estado: 'listo', dato: 'Configurados' } : { estado: 'falta', dato: 'Por configurar' };
  return { estado: 'listo', dato: activos.length === 1 ? activos[0].label : contar(activos.length, 'método activo', 'métodos activos') };
}

function redes(tienda, puedeAgregar) {
  if (!tienda) return CARGANDO;
  const links = socialLinksFromVerification(tienda);
  const puestas = SOCIAL_NETWORKS.filter((red) => links[red.key]).map((red) => red.label);
  if (puestas.length) return { estado: 'listo', dato: puestas.join(', ') };
  // Sin «Editar perfil» no se le propone agregarlas; la vista sigue abierta para compartir su enlace.
  return puedeAgregar ? { estado: 'opcional', dato: 'Opcional' } : { estado: 'neutro', dato: 'Comparte tu tienda' };
}

function asistente(visibilidad) {
  const pasos = visibilidad?.pasos || [];
  if (!pasos.length) return { estado: 'neutro', dato: 'Ver mi podio' };
  const hechos = pasos.filter((paso) => paso.completo).length;
  return hechos === pasos.length ? { estado: 'listo', dato: 'Perfil completo' } : { estado: 'falta', dato: `${hechos} de ${pasos.length} pasos` };
}

function banco({ cuenta, cuentaLeida, cuentaCompleta }) {
  if (!cuentaLeida) return { estado: 'neutro', dato: 'Ver mi cuenta' };
  if (!cuentaCompleta) return { estado: 'falta', dato: 'Por registrar' };
  return { estado: 'listo', dato: `${cuenta.bankName} ···${String(cuenta.bankAccountNumber).slice(-4)}` };
}

/**
 * Estado y dato de cada función: { id: { estado: 'listo' | 'falta' | 'opcional' | 'neutro' | 'bloqueada' (el plan no la trae), dato } }.
 * Lo que no se pudo leer queda «neutro»: no se le reclama a la tienda algo que no se comprobó.
 */
export function estadoFunciones({ tienda, cuenta, cuentaLeida, cuentaCompleta, verificacion, certificado, visibilidad, favoritos, permitido = () => true }) {
  const marcas = tienda?.marcasEspecialistas?.length || 0;
  const estados = {
    tienda_asistente: asistente(visibilidad),
    tienda_redes: redes(tienda, permitido('perfil.editar')),
    tienda_documentos: documentos({ verificacion, certificado }),
    tienda_envios: envios(tienda),
    tienda_bancarios: banco({ cuenta, cuentaLeida, cuentaCompleta }),
    tienda_marcas: !tienda ? CARGANDO : marcas ? { estado: 'listo', dato: contar(marcas, 'marca', 'marcas') } : { estado: 'falta', dato: 'Por elegir' },
    notificaciones: { estado: 'neutro', dato: 'Qué avisos recibes' },
    cambiar_clave: { estado: 'neutro', dato: 'Con código a tu correo' },
    favoritos: { estado: 'neutro', dato: favoritos ? contar(favoritos, 'repuesto guardado', 'repuestos guardados') : 'Lo que guardes' },
  };
  Object.entries(PERMISO_DE_VISTA).forEach(([id, permiso]) => { if (estados[id] && !SE_ENTRA_IGUAL.includes(id) && !permitido(permiso)) estados[id] = { estado: 'bloqueada', dato: 'No está en tu plan' }; });
  return estados;
}

/** Las funciones que faltan, de la más urgente a la menos. */
export const funcionesQueFaltan = (estados) => NECESARIAS.filter((id) => estados[id].estado === 'falta');

/** Porcentaje de lo necesario que ya se comprobó listo. Lo que el plan no trae no cuenta. */
export function avanceConfiguracion(estados) {
  const cuentan = NECESARIAS.filter((id) => estados[id].estado !== 'bloqueada');
  return Math.round((cuentan.filter((id) => estados[id].estado === 'listo').length / cuentan.length) * 100);
}

const CONSEJOS = {
  tienda_bancarios: ['Falta tu cuenta bancaria. Sin ella no podemos depositarte lo que vendes.', 'Registrar mi cuenta'],
  tienda_envios: ['Cuéntame cómo entregas: lo necesitas para publicar repuestos.', 'Configurar envíos'],
  tienda_asistente: ['Dime qué repuestos trabajas y te recomiendo a quienes los buscan.', 'Que me recomiendes'],
  tienda_marcas: ['¿Qué marcas conoces mejor? Con eso te encuentran los compradores correctos.', 'Elegir mis marcas'],
};
const CONSEJO_DOCUMENTOS = {
  corregir: ['Hay algo por corregir en tus documentos. Veámoslo primero.', 'Ver qué falta'],
  certificado: ['Toca renovar tu certificado de cumplimiento del SII.', 'Subir certificado'],
};

/** Lo único que dice Repuestín ahora: { texto, boton, ir }. */
export function consejoConfiguracion(estados) {
  const [falta] = funcionesQueFaltan(estados);
  if (falta) {
    const [texto, boton] = falta === 'tienda_documentos' ? CONSEJO_DOCUMENTOS[estados[falta].motivo] : CONSEJOS[falta];
    return { texto, boton, ir: falta };
  }
  // Algo sigue cargando, no respondió o está en revisión: no se felicita por lo que no se comprobó.
  if (avanceConfiguracion(estados) < 100) return { texto: 'Aquí está todo lo de tu tienda. Toca lo que quieras ajustar.' };
  if (estados.tienda_redes.estado === 'opcional') return { texto: 'Lo importante está listo. ¿Sumamos tus redes para que te sigan?', boton: 'Agregar mis redes', ir: 'tienda_redes' };
  return { texto: '¡Todo en orden! Tu tienda está lista para vender. Si algo cambia, lo ajustas aquí.' };
}
