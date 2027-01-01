import { BadgeCheck, BookOpen, Camera, Clock, Image, MapPin, Megaphone, Package, Phone, Share2, ShieldCheck, Store, UserCog, Wrench } from 'lucide-react';
import { buildAgendaPreview, createDefaultAgendaConfig } from '../data/agendaConfig';
import { resumenSemana } from './horarioTaller';
import { hoursFromRecord, needsRegularHours, workshopHoursMissing } from '../data/workshopHours';
import { DEFAULT_TALLER_COVER, formatRut, isValidRut } from '../services/adapters';
import { profilePath } from '../routes/paths';

/** Los tres bloques de «Mi taller: datos y diseño»: primero lo que ven los clientes, al final lo propio. */
export const GRUPOS = [
  { id: 'datos', titulo: 'Datos de tu taller', detalle: 'Lo que usan tus clientes para llegar a ti' },
  { id: 'perfil', titulo: 'Tu perfil', detalle: 'Cómo te ven' },
  { id: 'cuenta', titulo: 'Tu cuenta y tus compras', detalle: 'Solo lo ves tú' },
];

/** `campos`: lo que se guarda con «Guardar cambios»; `alMomento`: se publica al instante; `permiso`: el del plan que la abre completa. */
export const SECCIONES = [
  { id: 'identidad', grupo: 'datos', titulo: 'Nombre y logo', Icono: Store, tono: '#0F4EC2', alMomento: true, detalle: 'Cómo se llama tu taller y la imagen con que te reconocen.' },
  { id: 'direccion', grupo: 'datos', titulo: 'Dirección', Icono: MapPin, tono: '#d6161d', campos: ['domicilio'], detalle: 'Aquí llegan tus clientes. Sale en tu perfil con el mapa.' },
  { id: 'contacto', grupo: 'datos', titulo: 'Teléfono y WhatsApp', Icono: Phone, tono: '#0e7a4b', campos: ['telefono', 'whatsapp'], permiso: 'contacto.whatsapp', detalle: 'Por aquí te llaman y te escriben tus clientes. Es también el teléfono de tu cuenta.' },
  { id: 'horario', grupo: 'datos', titulo: 'Horario y citas', Icono: Clock, tono: '#7c3aed', campos: ['horario', 'reservas'], permiso: 'citas.max_mes', detalle: 'Cuándo atiendes, si recibes urgencias y las horas que se pueden agendar.' },
  { id: 'servicios', grupo: 'perfil', titulo: 'Servicios y precios', Icono: Wrench, tono: '#c2410c', alMomento: true, detalle: 'Lo que haces, desde cuánto y las marcas en que eres especialista. Sin servicios no apareces en el buscador.' },
  { id: 'portada', grupo: 'perfil', titulo: 'Portada', Icono: Image, tono: '#0F4EC2', alMomento: true, detalle: 'Lo primero que ve el cliente, en tu perfil y en el buscador.' },
  { id: 'fotos', grupo: 'perfil', titulo: 'Fotos', Icono: Camera, tono: '#0e7490', alMomento: true, permiso: 'fotos.max', detalle: 'Tu taller, tu equipo y trabajos terminados.' },
  { id: 'sobre', grupo: 'perfil', titulo: 'Sobre tu taller', Icono: BookOpen, tono: '#7c3aed', campos: ['descripcion', 'anios', 'garantia'], detalle: 'Quién eres, tu experiencia y tu garantía. Se publica cuando están las tres.' },
  { id: 'distingue', grupo: 'perfil', titulo: 'Lo que te distingue', Icono: BadgeCheck, tono: '#0e7a4b', campos: ['atributos', 'equipamiento'], detalle: 'Por qué elegirte. Marca solo lo que cumples.' },
  { id: 'aviso', grupo: 'perfil', titulo: 'Aviso y promociones', Icono: Megaphone, tono: '#d6161d', campos: ['aviso'], permiso: 'pagina.color_aviso', detalle: 'Una cinta en movimiento sobre tu perfil y un banner con tus ofertas.' },
  { id: 'compartir', grupo: 'perfil', titulo: 'Compartir', Icono: Share2, tono: '#be185d', detalle: 'Lleva clientes a tu perfil con el enlace o un cartel con código QR.' },
  { id: 'acreditacion', grupo: 'cuenta', titulo: 'Acreditación', Icono: ShieldCheck, tono: '#0e7a4b', detalle: 'RepuesTop revisó tus documentos. Estos datos son los que verificamos.' },
  { id: 'cuenta', grupo: 'cuenta', titulo: 'Cuenta y seguridad', Icono: UserCog, tono: '#475569', campos: ['responsable'], detalle: 'Quién responde por el taller, su contraseña y los avisos que recibe.' },
  { id: 'compras', grupo: 'cuenta', titulo: 'Entrega y factura', Icono: Package, tono: '#0e7490', campos: ['facturaRut', 'facturaRazonSocial', 'facturaGiro'], detalle: 'Dónde recibes los repuestos que compras y los datos de tu factura. Tus clientes no ven nada de esto.' },
];

/** Los nueve dígitos de un celular chileno, con o sin +56. */
export const nueveDigitos = (telefono) => String(telefono || '').replace(/\D/g, '').replace(/^56(?=\d{9})/, '').slice(0, 9);

export const telefonoLegible = (digitos) => (digitos ? `+56 ${digitos[0]} ${digitos.slice(1, 5)} ${digitos.slice(5)}`.trim() : '');

const textoFactura = (valor) => (valor ? String(valor) : '');

/** Lo guardado, en los mismos campos del borrador. */
export function guardadosDe(user, { taller, info, vitrina, expediente, agenda }) {
  return {
    responsable: user?.userName || user?.nombre || '',
    facturaRut: user?.facturaRut ? formatRut(user.facturaRut) : '',
    facturaRazonSocial: textoFactura(user?.facturaRazonSocial),
    facturaGiro: textoFactura(user?.facturaGiro),
    telefono: nueveDigitos(taller.phone || expediente?.telefono || user?.phone),
    whatsapp: nueveDigitos(taller.whatsapp),
    domicilio: Boolean(taller.homeService),
    horario: hoursFromRecord(expediente, agenda),
    reservas: Boolean(taller.bookingSwitchOn ?? taller.hasOnlineBooking),
    descripcion: info?.descripcion || '',
    anios: info?.aniosExperiencia != null ? String(info.aniosExperiencia) : '',
    garantia: info?.garantia || '',
    equipamiento: info?.equipamiento || [],
    atributos: vitrina.atributos || [],
    aviso: vitrina.aviso || '',
  };
}

/** Solo lo que de verdad cambió: volver al valor guardado no cuenta como cambio. */
export const cambiosDe = (borrador, guardados) => Object.fromEntries(
  Object.entries(borrador).filter(([campo, valor]) => JSON.stringify(valor) !== JSON.stringify(guardados[campo])),
);

/** El horario al elegir atender por hora: parte de lunes a viernes si aún no hay uno. */
export const conHorario = (horario) => ({ ...horario, horario: horario.horario || createDefaultAgendaConfig() });

export const solo24Horas = ({ horario }) => horario.atiende24Horas === true && horario.tieneHorarioNormal === false;

/** El horario en una línea, como se lee en el perfil. */
export function textoHorario({ horario }) {
  if (solo24Horas({ horario })) return 'Atención 24 horas';
  if (!needsRegularHours(horario) || !horario.horario) return '';
  return resumenSemana(buildAgendaPreview(horario.horario).map(({ day, hours }) => ({ day, open: hours?.start, close: hours?.end })));
}

const segun = (bien) => (bien ? 'listo' : 'falta');
const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** 'listo', 'falta', 'opcional' o 'bloqueada' de cada sección. `situacion`: { valores, taller, vitrina, maximoFotos }. */
export function estadoSecciones({ valores, taller, vitrina, maximoFotos }) {
  return {
    identidad: segun(taller.logo),
    direccion: segun(taller.address),
    contacto: segun(valores.telefono.length === 9),
    horario: segun(!workshopHoursMissing(valores.horario).length),
    servicios: segun(taller.services.length > 0),
    // Sin elegir una, el perfil ya muestra la portada de RepuesTop.
    portada: taller.cover === DEFAULT_TALLER_COVER ? 'opcional' : 'listo',
    fotos: maximoFotos === 0 ? 'bloqueada' : segun(taller.photos.length > 0),
    sobre: segun(valores.descripcion.trim() && valores.anios && valores.garantia),
    distingue: segun(valores.atributos.length > 0),
    aviso: valores.aviso.trim() || vitrina.banner ? 'listo' : vitrina.avisoPermitido === false && !vitrina.bannerPermitido ? 'bloqueada' : 'opcional',
    compartir: 'opcional',
    acreditacion: 'listo',
    cuenta: 'opcional',
    compras: 'opcional',
  };
}

/** Lo que dice cada mosaico cuando hay un dato que mostrar; los demás muestran su estado. */
export function textosSecciones({ valores, taller, vitrina, conWhatsapp = true }) {
  return {
    identidad: taller.name,
    ...(taller.address && { direccion: taller.address }),
    ...(valores.telefono.length === 9 && { contacto: valores.whatsapp || !conWhatsapp ? telefonoLegible(valores.telefono) : 'Sin WhatsApp' }),
    ...(textoHorario(valores) && { horario: textoHorario(valores) }),
    ...(taller.services.length > 0 && { servicios: cuantos(taller.services.length, 'servicio', 'servicios') }),
    portada: taller.cover === DEFAULT_TALLER_COVER ? 'La de RepuesTop' : 'Elegida',
    ...(taller.photos.length > 0 && { fotos: cuantos(taller.photos.length, 'foto', 'fotos') }),
    ...(valores.anios && { sobre: cuantos(Number(valores.anios), 'año en el rubro', 'años en el rubro') }),
    ...(valores.atributos.length > 0 && { distingue: cuantos(valores.atributos.length, 'elegido', 'elegidos') }),
    ...(vitrina.banner ? { aviso: 'Banner publicado' } : valores.aviso.trim() && { aviso: 'Aviso publicado' }),
    compartir: 'Enlace y cartel',
    acreditacion: 'Aprobada',
    cuenta: valores.responsable || 'Opcional',
    compras: valores.facturaRut ? `Factura ${valores.facturaRut}` : 'Opcional',
  };
}

/** Porcentaje listo: solo cuenta lo que un cliente necesita para elegir el taller. */
export function avanceTaller(estados) {
  const cuentan = Object.keys({ ...ANTES_DEL_PLAN, ...DESPUES_DEL_PLAN }).filter((id) => estados[id] !== 'bloqueada');
  return Math.round((cuentan.filter((id) => estados[id] === 'listo').length / cuentan.length) * 100);
}

/** Lo que se puede completar, en el orden en que conviene: para qué sirve y el texto de su botón. */
const ANTES_DEL_PLAN = {
  servicios: ['Agrega tu primer servicio con su precio: sin él no te puedo mostrar en el buscador.', 'Agregar servicio'],
  contacto: ['¿A qué número te llaman tus clientes? Déjalo aquí y sale en tu perfil.', 'Agregar teléfono'],
  direccion: ['No tengo la dirección de tu taller. Pide agregarla para que sepan cómo llegar.', 'Revisarla'],
  horario: ['Dime cuándo atiendes y tus clientes podrán agendar una hora contigo.', 'Definir horario'],
};
const DESPUES_DEL_PLAN = {
  identidad: ['Ponle cara a tu taller: con tu logo te reconocen al tiro.', 'Subir logo'],
  sobre: ['Cuéntales quién eres, tu experiencia y tu garantía. Dos o tres frases bastan.', 'Escribirlo'],
  fotos: ['Una foto de tu taller o de un trabajo terminado da mucha confianza.', 'Subir una foto'],
  distingue: ['¿Por qué elegirte a ti? Marca lo que te distingue.', 'Elegir'],
};

/** La primera sección por completar, para abrir la vista en ella. */
export const primeraPorCompletar = (estados) => (
  Object.keys({ ...ANTES_DEL_PLAN, ...DESPUES_DEL_PLAN }).find((id) => estados[id] === 'falta') || 'identidad'
);

/**
 * Lo único que dice Repuestín ahora: { texto, boton, ir }. `ir` es la sección que abre, 'guardar' o 'plan'; sin botón es solo
 * un consejo. `activo`: el taller ya sale en el buscador; `null` si no se pudo saber. `conWhatsapp` y `conCitas`: su plan los trae.
 */
export function consejoTaller({ estados, valores, activo, conPlan, pendientes, conWhatsapp = true, conCitas = true }) {
  const consejo = ([texto, boton], ir) => ({ texto, boton, ir });
  if (pendientes > 0) return consejo(['¡Va quedando muy bien! Guarda los cambios para que los vean tus clientes.', 'Guardar ahora'], 'guardar');
  const falta = (grupo) => Object.keys(grupo).find((id) => estados[id] === 'falta');
  const antes = falta(ANTES_DEL_PLAN);
  if (antes === 'horario' && !conCitas) return consejo(['Dime cuándo atiendes: tus clientes lo ven en tu perfil.', ANTES_DEL_PLAN.horario[1]], antes);
  if (antes) return consejo(ANTES_DEL_PLAN[antes], antes);
  if (activo === false) {
    return consejo(conPlan
      ? ['Tu taller está listo: activa tu plan para recibir citas en línea.', 'Activarlo']
      : ['Tu taller está listo, pero todavía no sale en el buscador. Mira cómo conseguirlo.', 'Ver mi plan'], 'plan');
  }
  if (conWhatsapp && !valores.whatsapp) return consejo(['Falta tu WhatsApp: es por donde más te van a escribir.', 'Agregarlo'], 'contacto');
  const despues = falta(DESPUES_DEL_PLAN);
  if (despues) return consejo(DESPUES_DEL_PLAN[despues], despues);
  return consejo(['¡Tu taller está impecable! Ahora compártelo para que te visiten.', 'Compartir'], 'compartir');
}

/** La dirección de una sección: `seccion=` la abre y `nuevo=1` parte un servicio nuevo. */
export const seccionTallerPath = (seccion, extra = '') => `${profilePath('mi_taller')}?seccion=${seccion}${extra}`;

/** Adónde va ahora un enlace de antes: cada vista que se juntó en «Mi taller», las citas y los clientes. `null` si sigue igual. */
export function destinoTaller(tab, params) {
  const nuevo = params.get('nuevo') === '1' ? '&nuevo=1' : '';
  const seccion = {
    taller_personalizar: 'aviso', servicios_taller: 'servicios', datos: 'compras', mis_direcciones: 'compras', notificaciones: 'cuenta', cambiar_clave: 'cuenta',
  }[tab];
  if (seccion) return seccionTallerPath(seccion, nuevo);
  if (tab !== 'mi_taller') return null;
  const con = (pestana, clave) => `${profilePath(pestana)}${params.get(clave) ? `?${clave}=${encodeURIComponent(params.get(clave))}` : ''}`;
  if (params.get('citas')) return con('citas_taller', 'cita');
  if (params.get('tab') === 'clientes') return con('clientes_taller', 'cliente');
  return null;
}

/** Por qué un cambio no se puede guardar todavía, o '' si está bien. */
export function errorDeSeccion(seccion, valores, cambios) {
  if (seccion === 'contacto' && valores.telefono.length !== 9) return 'Escribe un celular de 9 dígitos, por ejemplo 9 1234 5678.';
  if (seccion === 'contacto' && valores.whatsapp && valores.whatsapp.length !== 9) return 'El WhatsApp debe tener 9 dígitos.';
  if (seccion === 'horario') {
    const falta = workshopHoursMissing(valores.horario);
    return falta.length ? `Indica ${falta.join(', ')}.` : '';
  }
  // El equipamiento se guarda junto con la presentación: sin ella, se completa primero.
  if (seccion === 'sobre' || (seccion === 'distingue' && 'equipamiento' in cambios)) {
    if (!valores.descripcion.trim()) return 'Cuéntales a tus clientes quién eres.';
    if (!valores.anios || Number(valores.anios) > 80) return 'Indica tus años de experiencia (entre 0 y 80).';
    if (!valores.garantia) return 'Elige la garantía que das a tus trabajos.';
  }
  if (seccion === 'cuenta' && valores.responsable.trim().length < 2) return 'Escribe el nombre del responsable.';
  if (seccion === 'compras' && valores.facturaRut && !isValidRut(valores.facturaRut)) return 'El RUT de la factura no es válido. Revisa el dígito verificador.';
  return '';
}

/** En qué sección está el campo que el servidor pidió corregir. */
export const seccionDelCampo = (campo) => ({ descripcion: 'sobre', equipamiento: 'distingue', servicios24Horas: 'horario' }[campo]);

/** Dónde se corrige el error de una sección. */
export const seccionDelError = (seccion, valores) => (
  seccion === 'distingue' && !(valores.descripcion.trim() && valores.anios && valores.garantia) ? 'sobre' : seccion
);
