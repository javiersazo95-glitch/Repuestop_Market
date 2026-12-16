import { Bell, FileText, KeyRound, MapPin, Phone, UserRound, Wrench } from 'lucide-react';
import { isValidClPhone, isValidRut } from '../services/adapters';
import { LEVEL_LABEL, preferencesFromUser } from './notificationPreferences';

/** Las dos mitades de «Mis datos y perfil» (comprador y taller). */
export const GRUPOS_CUENTA = [{ id: 'datos', titulo: 'Tus datos' }, { id: 'cuenta', titulo: 'Tu cuenta' }];

const TALLER = { id: 'taller', grupo: 'datos', titulo: 'Tu taller', Icono: Wrench, tono: '#c27803', campos: [], detalle: 'La dirección con que acreditaste tu taller y dónde editar lo demás.' };
const SECCIONES = [
  { id: 'identidad', grupo: 'datos', titulo: 'Foto y nombre', Icono: UserRound, tono: '#0F4EC2', campos: ['nombre'], detalle: 'Cómo te llamas y la foto con que te reconocen en RepuesTop.' },
  { id: 'contacto', grupo: 'datos', titulo: 'Contacto', Icono: Phone, tono: '#7c3aed', campos: ['telefono'], detalle: 'Tu celular para coordinar y el correo con que entras.' },
  { id: 'direcciones', grupo: 'datos', titulo: 'Direcciones', Icono: MapPin, tono: '#d6161d', campos: [], alMomento: 'Se guarda al momento', detalle: 'Dónde recibes tus compras. La principal se usa en cotizaciones y pedidos.' },
  { id: 'factura', grupo: 'datos', titulo: 'Facturación', Icono: FileText, tono: '#0e7a4b', campos: ['rut', 'razonSocial', 'giro'], detalle: 'Guárdalos para no escribirlos cada vez que elijas «Factura» al pagar.' },
  { id: 'notificaciones', grupo: 'cuenta', titulo: 'Notificaciones', Icono: Bell, tono: '#c2410c', campos: [], alMomento: 'Se guarda al momento', detalle: 'Cuántos avisos quieres recibir. Vale también en la app.' },
  { id: 'clave', grupo: 'cuenta', titulo: 'Contraseña', Icono: KeyRound, tono: '#0e7490', campos: [], detalle: 'Cámbiala cuando quieras, sin cerrar tu sesión.' },
];

export const seccionesCuenta = (esTaller) => (esTaller ? SECCIONES.flatMap((s) => (s.id === 'factura' ? [s, TALLER] : [s])) : SECCIONES);

/** Los datos guardados en la cuenta, en texto. */
export function datosDeCuenta(user) {
  return {
    nombre: user?.userName || user?.nombre || '',
    telefono: user?.phone || user?.telefono || '',
    rut: user?.facturaRut || user?.taxId || '',
    razonSocial: user?.facturaRazonSocial || '',
    giro: user?.facturaGiro || '',
    correo: user?.email || '',
    direccion: [user?.address, user?.comuna || user?.city].filter(Boolean).join(', '),
    region: user?.region || '',
    avisos: preferencesFromUser(user).COMPRADOR,
  };
}

/** Estado y dato de cada mosaico: { id: { estado, dato } }. La facturación es opcional: no resta al avance. */
export function estadoCuenta(datos, foto) {
  const segun = (listo, dato, falta) => (listo ? { estado: 'listo', dato } : { estado: 'falta', dato: falta });
  const nombre = datos.nombre.trim();
  return {
    identidad: segun(nombre && foto, nombre, nombre ? 'Falta tu foto' : 'Falta tu nombre'),
    contacto: segun(datos.telefono.trim(), datos.telefono, 'Falta tu celular'),
    taller: { estado: 'opcional', dato: 'Acreditación' },
    direcciones: segun(datos.direccion, datos.direccion, 'Agrega una'),
    factura: datos.rut.trim() ? { estado: 'listo', dato: datos.rut } : { estado: 'opcional', dato: 'Opcional' },
    notificaciones: { estado: 'opcional', dato: LEVEL_LABEL[datos.avisos] },
    clave: { estado: 'opcional', dato: 'Con código al correo' },
  };
}

/** Porcentaje listo: nombre, foto, celular y dirección. */
export function avanceCuenta(datos, foto) {
  const partes = [datos.nombre.trim(), foto, datos.telefono.trim(), datos.direccion];
  return Math.round((partes.filter(Boolean).length / partes.length) * 100);
}

/** Lo que falta, en el orden en que conviene. Sin nada pendiente, `null`. */
export const loQueFaltaCuenta = (estados) => ['direcciones', 'contacto', 'identidad'].find((id) => estados[id].estado === 'falta') || null;

/** Lo único que dice Repuestín ahora: { texto, boton, ir }. `hace`: el botón sirve aunque la sección ya esté abierta. */
export function consejoCuenta({ datos, estados, pendientes, esTaller, disponibles }) {
  if (pendientes > 0) return { texto: '¡Va quedando muy bien! Guarda los cambios para no perderlos.', boton: 'Guardar ahora', ir: 'guardar', hace: true };
  const falta = loQueFaltaCuenta(estados);
  if (falta === 'direcciones') return { texto: '¿Dónde te mandamos tus repuestos? Con tu dirección te muestro los despachos de tu comuna.', boton: 'Agregar dirección', ir: 'direcciones' };
  if (falta === 'contacto') return { texto: 'Déjame un celular, para coordinar tus pedidos sin vueltas.', boton: 'Agregarlo', ir: 'contacto' };
  if (falta === 'identidad') {
    return datos.nombre.trim()
      ? { texto: '¡Ponle cara a tu cuenta! Con una foto te reconocen al tiro.', boton: 'Subir mi foto', ir: 'identidad', hace: 'foto' }
      : { texto: '¿Cómo te llamas? Así sé a quién le hablo.', boton: 'Escribirlo', ir: 'identidad' };
  }
  if (!datos.rut.trim()) return { texto: 'Todo al día. ¿Compras con factura? Guarda tu RUT y no lo escribes más.', boton: 'Agregar mi RUT', ir: 'factura' };
  if (esTaller) return { texto: '¡Tus datos están impecables! Ahora dejemos bonito tu taller.', boton: 'Personalizar mi taller', ir: 'taller_personalizar', hace: 'ir' };
  if (disponibles.has('subastas')) return { texto: '¡Tus datos están impecables! ¿Buscas un repuesto difícil? Encárgalo y las tiendas te responden.', boton: 'Encargar repuesto', ir: 'subastas', hace: 'ir' };
  return { texto: '¡Tus datos están impecables! Ya puedes comprar sin llenar nada de nuevo.' };
}

/** Por qué un cambio no se puede guardar todavía, o '' si está bien. */
export function errorDeCuenta(seccion, datos) {
  if (seccion === 'identidad' && datos.nombre.trim().length < 2) return 'Escribe tu nombre (mínimo 2 letras).';
  if (seccion === 'contacto' && datos.telefono.trim() && !isValidClPhone(datos.telefono)) return 'Escribe un celular chileno, por ejemplo +56 9 1234 5678.';
  if (seccion === 'factura' && datos.rut.trim() && !isValidRut(datos.rut)) return 'El RUT no es válido. Revisa el dígito verificador.';
  return '';
}
