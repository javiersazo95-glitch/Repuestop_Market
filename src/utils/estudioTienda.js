import { BookOpen, Camera, Clock, Image, MapPin, Megaphone, Share2, ShieldCheck, Star, Store, Tag, User } from 'lucide-react';
import { estadoDatos } from './datosTienda';
import { diasRestantes, plantillasDeLaFecha, textoTermino } from './promociones';

/** Las dos mitades de «Mi tienda: datos y diseño». */
export const GRUPOS = [{ id: 'datos', titulo: 'Datos de tu tienda' }, { id: 'diseno', titulo: 'Diseño de tu tienda' }];

/**
 * Las secciones de «Mi tienda: datos y diseño». `campos`: lo que se guarda con «Guardar cambios»; `alMomento`: se publica
 * al instante, sin pasar por él; `permiso`: el del plan que la abre. Los datos de la tienda y el horario se corrigen con cualquiera.
 */
export const SECCIONES = [
  { id: 'identidad', grupo: 'datos', titulo: 'Nombre y logo', Icono: Store, tono: '#0F4EC2', campos: ['nombre'], detalle: 'Cómo se llama tu tienda y la imagen con que te reconocen.' },
  { id: 'direccion', grupo: 'datos', titulo: 'Dirección', Icono: MapPin, tono: '#d6161d', campos: ['calle', 'comuna', 'region'], detalle: 'Aquí retiran tus clientes, parten tus despachos y llegan las devoluciones. En tu perfil sale solo la comuna.' },
  { id: 'horario', grupo: 'datos', titulo: 'Horario', Icono: Clock, tono: '#0e7a4b', campos: ['horario'], detalle: 'Los días y horas en que atiendes.' },
  { id: 'representante', grupo: 'datos', titulo: 'Representante', Icono: User, tono: '#7c3aed', campos: ['representante', 'telefono'], detalle: 'Quién responde por la tienda ante RepuesTop. Su teléfono y correo no salen en tu perfil público.' },
  { id: 'portada', grupo: 'diseno', permiso: 'perfil.editar', titulo: 'Portada', Icono: Image, tono: '#0F4EC2', alMomento: true, detalle: 'Lo primero que ve el comprador al entrar.' },
  { id: 'promociones', grupo: 'diseno', permiso: 'promociones.max', titulo: 'Promociones', Icono: Tag, tono: '#d6161d', alMomento: true, detalle: 'Un banner y una fila con tus repuestos rebajados, en el inicio de tu tienda.' },
  { id: 'destacados', grupo: 'diseno', permiso: 'perfil.editar', titulo: 'Destacados', Icono: Star, tono: '#c27803', campos: ['destacados'], detalle: 'Pasan en una fila en movimiento al inicio de tu tienda; «Ver más» los muestra todos.' },
  { id: 'aviso', grupo: 'diseno', permiso: 'perfil.editar', titulo: 'Aviso', Icono: Megaphone, tono: '#c2410c', campos: ['aviso'], detalle: 'Una cinta en movimiento sobre tu portada. Déjalo vacío para quitarlo.' },
  { id: 'historia', grupo: 'diseno', permiso: 'perfil.editar', titulo: 'Tu historia', Icono: BookOpen, tono: '#7c3aed', campos: ['descripcion', 'anioInicio'], detalle: 'Cuéntale al comprador quién eres. Sin teléfonos, correos ni direcciones web.' },
  { id: 'confianza', grupo: 'diseno', permiso: 'perfil.editar', titulo: 'Confianza', Icono: ShieldCheck, tono: '#0e7a4b', campos: ['atributos', 'garantia', 'cambios'], detalle: 'Garantía, cambios y lo que te distingue. Marca solo lo que cumples.' },
  { id: 'fotos', grupo: 'diseno', permiso: 'perfil.editar', titulo: 'Fotos', Icono: Camera, tono: '#0e7490', alMomento: true, detalle: 'Tu local, tu equipo o tu bodega: muestran que hay alguien detrás.' },
  { id: 'compartir', grupo: 'diseno', titulo: 'Compartir', Icono: Share2, tono: '#be185d', detalle: 'Lleva clientes a tu tienda con el enlace o un cartel con código QR.' },
];

/** Desplazamiento animado, salvo que la persona pida menos movimiento. */
export const desplazamiento = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

// La última sección que abrió la tienda, para seguir donde quedó.
const CLAVE_SECCION = 'repuestopTiendaSeccion:';
export function recordarSeccion(sellerId, seccion) {
  try { localStorage.setItem(CLAVE_SECCION + sellerId, seccion); } catch { /* sin almacenamiento */ }
}
export function ultimaSeccion(sellerId) {
  try { return localStorage.getItem(CLAVE_SECCION + sellerId); } catch { return null; }
}

export const BORRADOR_VACIO = {
  descripcion: '', anioInicio: '', horario: '', atributos: [], aviso: '', destacados: [], garantia: '', cambios: [],
};

/** Lo que se edita, tal como está guardado. */
export function borradorDe(datos) {
  return {
    descripcion: datos.descripcion || '',
    anioInicio: datos.anioInicio ? String(datos.anioInicio) : '',
    horario: datos.horario || '',
    atributos: datos.atributos || [],
    aviso: datos.aviso || '',
    destacados: datos.destacados || [],
    garantia: datos.garantia || '',
    cambios: datos.cambios || [],
  };
}

/** Solo los campos que cambiaron: el servidor no toca los que no viajan. */
export function camposCambiados(borrador, datos) {
  const guardado = borradorDe(datos);
  return Object.fromEntries(Object.entries(borrador)
    .filter(([campo, valor]) => JSON.stringify(valor) !== JSON.stringify(guardado[campo])));
}

/** 'listo', 'falta', 'opcional' o 'bloqueada' (el plan no la incluye) de cada sección. `tienda`: lo de `datosDeTienda`. */
export function estadoSecciones({ datos, borrador, promociones, logo, tienda, permitido = () => true }) {
  const segun = (bien) => (bien ? 'listo' : 'falta');
  const propios = estadoDatos({ ...tienda, horario: borrador.horario }, logo);
  const estados = {
    ...Object.fromEntries(Object.entries(propios).map(([id, { estado }]) => [id, estado])),
    promociones: segun(promociones.some((p) => p.vigente)),
    destacados: datos.maximoDestacados === 0 ? 'bloqueada' : segun(borrador.destacados.length > 0),
    portada: segun(Boolean(datos.portadaUrl)),
    aviso: datos.avisoPermitido === false ? 'bloqueada' : borrador.aviso.trim() ? 'listo' : 'opcional',
    historia: segun(Boolean(borrador.descripcion.trim())),
    confianza: segun(Boolean(borrador.atributos.length && borrador.garantia)),
    fotos: datos.maximoFotos === 0 ? 'bloqueada' : segun(datos.fotos.length > 0),
    compartir: 'opcional',
  };
  SECCIONES.forEach(({ id, permiso }) => { if (permiso && !permitido(permiso)) estados[id] = 'bloqueada'; });
  // Sin «Editar tu perfil» no puede subir el logo: no se le reclama.
  if (estados.identidad === 'falta' && !permitido('perfil.editar')) estados.identidad = 'opcional';
  return estados;
}

const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

/** Lo que dice cada mosaico cuando hay un dato que mostrar; los demás muestran su estado. */
export function textosSecciones({ datos, borrador, promociones, logo, tienda }) {
  const vigentes = promociones.filter((p) => p.vigente).length;
  return {
    ...Object.fromEntries(Object.entries(estadoDatos({ ...tienda, horario: borrador.horario }, logo)).map(([id, { dato }]) => [id, dato])),
    ...(vigentes > 0 && { promociones: cuantos(vigentes, 'activa', 'activas') }),
    ...(borrador.destacados.length > 0 && { destacados: cuantos(borrador.destacados.length, 'elegido', 'elegidos') }),
    ...(datos.fotos.length > 0 && { fotos: cuantos(datos.fotos.length, 'foto', 'fotos') }),
  };
}

/** Porcentaje listo. Lo opcional y lo que el plan no incluye no cuentan. */
export function avanceTienda(estados) {
  const cuentan = Object.values(estados).filter((e) => e === 'listo' || e === 'falta');
  const opcionales = estados.aviso === 'listo' ? 1 : 0;
  const listas = cuentan.filter((e) => e === 'listo').length - opcionales;
  return Math.round((listas / (cuentan.length - opcionales)) * 100);
}

/** Lo que se puede completar, en el orden en que conviene: para qué sirve y el texto de su botón. */
export const FALTANTES = {
  direccion: ['¿Dónde está tu tienda? Con tu dirección saben dónde retirar y de dónde despachas.', 'Agregar dirección'],
  horario: ['Dime a qué hora atiendes, para que nadie llegue con la cortina abajo.', 'Definir horario'],
  identidad: ['Ponle cara a tu tienda: con tu nombre y tu logo te reconocen al tiro.', 'Completar'],
  representante: ['Déjanos un celular para avisarte si pasa algo con tu tienda.', 'Agregarlo'],
  portada: ['Pon una portada: es lo primero que mira un comprador.', 'Elegirla'],
  destacados: ['Elige tus mejores repuestos y los hago desfilar al inicio de tu tienda.', 'Elegir repuestos'],
  historia: ['Cuéntame de tu tienda. Dos o tres frases bastan para que te conozcan.', 'Escribirla'],
  confianza: ['Di tu garantía y qué te distingue, para que te compren con confianza.', 'Completar'],
  fotos: ['Una foto de tu local o tu equipo muestra que hay alguien detrás.', 'Subir una foto'],
  promociones: ['Arma una promoción: elige un banner, rebaja unos repuestos y la publicamos.', 'Crear promoción'],
};

const PASOS_PROMOCION = [
  'Elige el banner que más te guste. Míralo puesto en tu tienda antes de decidir.',
  'Agrega repuestos y dime a cuánto los dejas. Yo tacho el precio anterior.',
  'Último paso: ¿hasta cuándo dura? Después, los precios vuelven solos.',
];

/**
 * Lo único que dice Repuestín ahora: { texto, boton, ir, plantilla }. Va de lo más urgente a lo menos; `ir` es la
 * sección que abre (o 'guardar') y, sin botón, es solo un consejo. `armando` es que la promoción a medias está a la vista.
 */
export function consejoRepuestin({ estados, promociones, plantillas, borradorPromocion, armando, pendientes, hoy }) {
  if (armando) return { texto: PASOS_PROMOCION[borradorPromocion.paso - 1] };
  if (pendientes > 0) return { texto: '¡Va quedando muy bien! Guarda los cambios para que los vean tus compradores.', boton: 'Guardar ahora', ir: 'guardar' };
  if (borradorPromocion) return { texto: 'Dejaste una promoción a medias. ¿La terminamos?', boton: 'Seguir', ir: 'promociones' };

  const vigentes = promociones.filter((p) => p.vigente);
  const porTerminar = vigentes.find((p) => diasRestantes(p.hasta) <= 2);
  const conPromociones = estados.promociones !== 'bloqueada';
  if (porTerminar && conPromociones) {
    const nombre = plantillas.find((p) => p.codigo === porTerminar.plantilla)?.etiqueta;
    return { texto: `${textoTermino(porTerminar.hasta)} tu promoción${nombre ? ` «${nombre}»` : ''}. ¿Le damos más días?`, boton: 'Revisarla', ir: 'promociones', promocion: porTerminar };
  }
  const falta = Object.keys(FALTANTES).find((id) => estados[id] === 'falta');
  const loQueFalta = falta && { texto: FALTANTES[falta][0], boton: FALTANTES[falta][1], ir: falta };
  // Los datos básicos van antes que vender más.
  if (falta && SECCIONES.find(({ id }) => id === falta).grupo === 'datos') return loQueFalta;
  const deFecha = plantillasDeLaFecha(hoy).find(({ codigo }) => plantillas.some((p) => p.codigo === codigo));
  if (!vigentes.length && deFecha && conPromociones) {
    return { texto: `${deFecha.motivo}. ¿Armamos una promoción? Ya te tengo el banner.`, boton: 'Crearla', ir: 'promociones', plantilla: deFecha.codigo };
  }
  if (falta) return loQueFalta;
  return { texto: '¡Tu tienda está impecable! Ahora compártela para que te visiten.', boton: 'Compartir', ir: 'compartir' };
}
