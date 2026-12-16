import { BookOpen, Camera, Clock, Image, MapPin, Megaphone, Share2, ShieldCheck, Star, Store, Tag, Wrench } from 'lucide-react';
import { getAgendaSummaryText } from '../data/agendaConfig';
import { needsRegularHours, workshopHoursMissing } from '../data/workshopHours';

/** Las dos mitades de «Personalizar mi taller», como en «Mi tienda: datos y diseño». */
export const GRUPOS_TALLER = [{ id: 'datos', titulo: 'Datos de tu taller' }, { id: 'diseno', titulo: 'Diseño de tu taller' }];

const AL_MOMENTO = 'Se publica al momento';

/** `campos`: lo que se guarda con «Guardar cambios»; `alMomento`: se publica al instante, sin pasar por él. */
export const SECCIONES_TALLER = [
  { id: 'identidad', grupo: 'datos', titulo: 'Nombre y logo', Icono: Store, tono: '#0F4EC2', campos: [], alMomento: AL_MOMENTO, detalle: 'Cómo se llama tu taller y la imagen con que te reconocen.' },
  { id: 'direccion', grupo: 'datos', titulo: 'Dirección', Icono: MapPin, tono: '#d6161d', campos: [], detalle: 'Dónde te encuentran tus clientes.' },
  { id: 'horario', grupo: 'datos', titulo: 'Horario', Icono: Clock, tono: '#0e7a4b', campos: ['horario'], detalle: 'Cuándo atiendes y si ofreces urgencias 24/7. Es la base de tu agenda de citas.' },
  { id: 'servicios', grupo: 'datos', titulo: 'Servicios', Icono: Wrench, tono: '#7c3aed', campos: [], detalle: 'Lo que ofreces y desde cuánto. Con al menos uno, tu taller puede aparecer en el buscador.' },
  { id: 'portada', grupo: 'diseno', titulo: 'Portada', Icono: Image, tono: '#0F4EC2', campos: [], alMomento: AL_MOMENTO, detalle: 'Lo primero que ve el cliente, en tu perfil y en el buscador de talleres.' },
  { id: 'destacados', grupo: 'diseno', titulo: 'Destacados', Icono: Star, tono: '#c27803', campos: ['destacados'], detalle: 'Los servicios que quieres mostrar primero en tu perfil.' },
  { id: 'aviso', grupo: 'diseno', titulo: 'Aviso', Icono: Megaphone, tono: '#c2410c', campos: ['aviso'], detalle: 'Una cinta en movimiento sobre tu perfil. Déjalo vacío para quitarlo.' },
  { id: 'promocion', grupo: 'diseno', titulo: 'Promoción', Icono: Tag, tono: '#d6161d', campos: [], alMomento: AL_MOMENTO, detalle: 'Un banner con tu oferta del momento, en tu perfil.' },
  { id: 'historia', grupo: 'diseno', titulo: 'Tu historia', Icono: BookOpen, tono: '#7c3aed', campos: ['descripcion', 'anios'], detalle: 'Cuéntale al cliente quién eres. Sin teléfonos, correos ni direcciones web.' },
  { id: 'confianza', grupo: 'diseno', titulo: 'Confianza', Icono: ShieldCheck, tono: '#0e7a4b', campos: ['atributos', 'garantia', 'equipamiento'], detalle: 'Tu garantía, tu equipamiento y lo que te distingue. Marca solo lo que cumples.' },
  { id: 'fotos', grupo: 'diseno', titulo: 'Fotos', Icono: Camera, tono: '#0e7490', campos: [], alMomento: AL_MOMENTO, detalle: 'Tu taller y tus trabajos terminados: muestran cómo trabajas.' },
  { id: 'compartir', grupo: 'diseno', titulo: 'Compartir', Icono: Share2, tono: '#be185d', campos: [], detalle: 'Lleva clientes a tu taller con el enlace o un cartel con código QR.' },
];

// Mismos topes que `TallerInfoDTOs.Request` del backend.
export const MAX_DESCRIPCION = 400;
export const MAX_ANIOS = 80;
export const MAX_EQUIPAMIENTO = 10;
const CAMPOS_INFO = ['descripcion', 'anios', 'garantia', 'equipamiento'];

/** Lo que se edita, tal como está guardado. `horario` es el de `hoursFromRecord`. */
export function borradorTaller({ datos, info, horario }) {
  return {
    aviso: datos.aviso || '',
    atributos: datos.atributos || [],
    destacados: (datos.destacados || []).map(String),
    descripcion: info?.descripcion || '',
    anios: info?.aniosExperiencia != null ? String(info.aniosExperiencia) : '',
    garantia: info?.garantia || '',
    equipamiento: Array.isArray(info?.equipamiento) ? info.equipamiento : [],
    horario,
  };
}

/** Los campos que cambiaron respecto de lo guardado. */
export const cambiosTaller = (borrador, guardado) => Object.keys(borrador).filter((campo) => JSON.stringify(borrador[campo]) !== JSON.stringify(guardado[campo]));

export const cambiaInfo = (cambiados) => CAMPOS_INFO.some((campo) => cambiados.includes(campo));

/** El horario en una frase corta, o '' si falta. */
export function textoHorario(horario) {
  if (!horario || workshopHoursMissing(horario).length > 0) return '';
  const normal = needsRegularHours(horario) ? getAgendaSummaryText(horario.horario).split(' · bloques')[0] : '';
  return [horario.atiende24Horas && '24/7', normal].filter(Boolean).join(' · ');
}

/** 'listo', 'falta', 'opcional' o 'bloqueada' (el plan no la incluye) de cada sección. */
export function estadoTaller({ datos, taller, borrador, maxFotos }) {
  const segun = (bien) => (bien ? 'listo' : 'falta');
  return {
    identidad: segun(taller.logo),
    direccion: segun(taller.address),
    horario: segun(textoHorario(borrador.horario)),
    servicios: segun(taller.services.length > 0),
    portada: segun(taller.cover),
    destacados: datos.maximoDestacados > 0 ? segun(borrador.destacados.length > 0) : 'bloqueada',
    aviso: datos.avisoPermitido === false ? 'bloqueada' : borrador.aviso.trim() ? 'listo' : 'opcional',
    promocion: !datos.bannerPermitido ? 'bloqueada' : datos.banner ? 'listo' : 'opcional',
    historia: segun(borrador.descripcion.trim() && borrador.anios),
    confianza: segun(borrador.garantia && borrador.atributos.length > 0),
    fotos: maxFotos === 0 ? 'bloqueada' : segun(taller.photos.length > 0),
    compartir: 'opcional',
  };
}

const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que dice cada mosaico cuando hay un dato que mostrar; los demás muestran su estado. */
export function textosTaller({ datos, taller, borrador, estados }) {
  return {
    identidad: taller.logo ? taller.name : 'Falta tu logo',
    direccion: taller.commune || 'Sin registrar',
    horario: textoHorario(borrador.horario) || 'Por definir',
    ...(taller.services.length > 0 && { servicios: cuantos(taller.services.length, 'publicado', 'publicados') }),
    ...(borrador.destacados.length > 0 && { destacados: cuantos(borrador.destacados.length, 'elegido', 'elegidos') }),
    ...(taller.photos.length > 0 && { fotos: cuantos(taller.photos.length, 'foto', 'fotos') }),
    ...(estados.promocion === 'bloqueada' && { promocion: 'Plan Avanzado' }),
    ...(datos.banner && { promocion: 'Activa' }),
  };
}

// Se pueden dejar sin usar: no restan ni suman al avance.
const OPCIONALES = ['aviso', 'promocion', 'compartir'];

/** Porcentaje listo. Lo opcional y lo que el plan no incluye no cuentan. */
export function avanceTaller(estados) {
  const cuentan = Object.entries(estados).filter(([id, estado]) => !OPCIONALES.includes(id) && estado !== 'bloqueada');
  return Math.round((cuentan.filter(([, estado]) => estado === 'listo').length / cuentan.length) * 100);
}

/** Lo que se puede completar, en el orden en que conviene: para qué sirve y el texto de su botón. */
const FALTANTES = {
  servicios: ['Agrega tu primer servicio con su precio: sin él, tu taller no aparece en el buscador.', 'Ver servicios'],
  horario: ['Dime a qué hora atiendes, para que nadie llegue con la cortina abajo.', 'Definir horario'],
  identidad: ['Ponle cara a tu taller: con tu logo te reconocen al tiro.', 'Subir mi logo'],
  portada: ['Pon una portada: es lo primero que mira un cliente.', 'Elegirla'],
  historia: ['Cuéntame de tu taller. Dos o tres frases bastan para que te conozcan.', 'Escribirla'],
  confianza: ['Di tu garantía y qué te distingue, para que te dejen el auto con confianza.', 'Completar'],
  fotos: ['Una foto de tu taller o de un trabajo terminado muestra cómo trabajas.', 'Subir una foto'],
  destacados: ['Elige tus mejores servicios y los pongo primero en tu perfil.', 'Elegir servicios'],
};

export const loQueFaltaTaller = (estados) => Object.keys(FALTANTES).find((id) => estados[id] === 'falta') || null;

/** Lo único que dice Repuestín ahora: { texto, boton, ir }. `hace`: el botón sirve aunque la sección ya esté abierta. */
export function consejoTaller({ estados, pendientes }) {
  if (pendientes > 0) return { texto: '¡Va quedando muy bien! Guarda los cambios para que los vean tus clientes.', boton: 'Guardar ahora', ir: 'guardar', hace: 'guardar' };
  const falta = loQueFaltaTaller(estados);
  if (falta) return { texto: FALTANTES[falta][0], boton: FALTANTES[falta][1], ir: falta };
  return { texto: '¡Tu taller está impecable! Ahora compártelo para que te visiten.', boton: 'Compartir', ir: 'compartir' };
}

/** Lo que impide guardar: { seccion, texto } o `null`. La historia y la garantía se guardan juntas: una pide la otra. */
export function errorTaller(borrador, cambiados) {
  if (cambiados.includes('horario')) {
    const falta = workshopHoursMissing(borrador.horario);
    if (falta.length > 0) return { seccion: 'horario', texto: `Indica ${falta.join(', ')}.` };
  }
  if (!cambiaInfo(cambiados)) return null;
  if (!borrador.descripcion.trim()) return { seccion: 'historia', texto: 'Escribe tu historia: se guarda junto con tu garantía.' };
  const anios = parseInt(borrador.anios, 10);
  if (!Number.isFinite(anios) || anios > MAX_ANIOS) return { seccion: 'historia', texto: `Indica tus años de experiencia (entre 0 y ${MAX_ANIOS}).` };
  if (!borrador.garantia) return { seccion: 'confianza', texto: 'Elige la garantía de tus trabajos: se guarda junto con tu historia.' };
  return null;
}
