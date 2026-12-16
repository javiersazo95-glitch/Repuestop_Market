/**
 * Planes de Automotora y de Garage. Por ahora son una MUESTRA: sin precio y con las funciones que ya existen.
 *
 * Para completarlos cuando estén definidos, en `planes` de cada perfil:
 *   - `precio`: mensualidad en pesos, IVA incluido (por ejemplo 19990). Mientras sea `null` se lee «Precio pronto».
 *   - `incluye`: lo que trae ese plan. Se pueden agregar más planes a la lista: cada uno es una tarjeta.
 *   - `destacado: true`: el que recomienda Repuestín.
 * Cuando todos los planes de un perfil tienen precio, el aviso de «muestra» desaparece solo.
 */
import { BellRing, Boxes, FileClock, HandCoins, Inbox, KeyRound, MessagesSquare, ScanSearch, Store, Tags } from 'lucide-react';
import { ROUTES, profilePath } from '../routes/paths';

export const PLANES_PROXIMOS = {
  automotora: {
    clave: 'automotora', etiqueta: 'Automotoras', detalle: 'Vendo vehículos', ruta: ROUTES.benefitsDealers,
    titulo: 'Tu flota publicada.', tituloFuerte: 'Compradores que preguntan.',
    subtitulo: 'Publica tus autos, responde ofertas y vende con tu marca a la vista.',
    foto: '/automotora/portada-panel.webp', fotoAlt: 'Autos frente a una automotora de noche',
    saludo: '¡Hola! Soy Repuestín. Muéstrame tus autos y yo te aviso cuando alguien pregunte.',
    cta: 'Registrar mi automotora', ctaCuenta: 'Ir a mi panel', rutaCuenta: profilePath('resumen'),
    funcionesTitulo: 'Todo para vender tus autos',
    funciones: [
      { Icono: Boxes, tono: '#8f1d35', titulo: 'Tu flota en un lugar', texto: 'Agrega autos por patente y mira cuáles están publicados, pausados o vendidos.' },
      { Icono: Tags, tono: '#0F4EC2', titulo: 'Avisos con fotos y precio', texto: 'Cada aviso compara su precio con el del mercado y muestra el estado del auto.' },
      { Icono: Inbox, tono: '#0e7a4b', titulo: 'Una sola bandeja', texto: 'Preguntas, ofertas y mensajes juntos, con lo urgente primero.' },
      { Icono: Store, tono: '#6d28d9', titulo: 'Tu perfil público', texto: 'Tu logo, tus datos y toda tu vitrina, con el sello de automotora verificada.' },
      { Icono: HandCoins, tono: '#b45309', titulo: 'Ofertas en línea', texto: 'Recibes la oferta, la aceptas o conversas, sin salir de RepuesTop.' },
      { Icono: MessagesSquare, tono: '#0b74c9', titulo: 'Comunidad y concursos', texto: 'Publica, responde y hazte conocido entre quienes buscan auto.' },
    ],
    planes: [
      { codigo: 'AUTOMOTORA', nombre: 'Plan Automotora', lema: 'Para vender tu flota', precio: null, destacado: true, incluye: ['Tu flota y tus avisos', 'Bandeja de preguntas y ofertas', 'Perfil público con tu marca', 'Cifras de cada aviso'] },
    ],
    popup: {
      titulo: '¿Tienes una automotora? ¡Mostremos tu flota!',
      texto: 'Publica tus autos, recibe ofertas y responde todo desde un solo panel.',
      puntos: ['Tu flota y tus avisos en un lugar', 'Preguntas y ofertas en tu bandeja', 'Perfil público con tu marca'],
    },
  },
  garage: {
    clave: 'garage', etiqueta: 'Garage', detalle: 'Cuido mi auto', ruta: ROUTES.benefitsGarage,
    titulo: 'La vida de tu auto,', tituloFuerte: 'siempre a la vista.',
    subtitulo: 'Sabe qué pieza toca cambiar, guarda sus papeles y vende con su historial al día.',
    foto: '/garage/portada-taller.webp', fotoAlt: 'Un auto en un taller ordenado',
    saludo: '¡Hola! Soy Repuestín. Dame tu patente y yo te digo cómo está tu auto.',
    cta: 'Crear mi Garage', ctaCuenta: 'Ir a mi Garage', rutaCuenta: profilePath('garage'),
    funcionesTitulo: 'Todo para cuidar tu auto',
    funciones: [
      { Icono: ScanSearch, tono: '#0F4EC2', titulo: 'Tu auto en 3D', texto: 'Gíralo y toca una zona para ver cuánta vida le queda a cada pieza.' },
      { Icono: BellRing, tono: '#b45309', titulo: 'Mantenciones a tiempo', texto: 'Repuestín te dice qué toca cambiar, por kilómetros y por fecha.' },
      { Icono: FileClock, tono: '#0e7a4b', titulo: 'Papeles e historial', texto: 'Documentos con su vencimiento y todo lo que le has hecho al auto.' },
      { Icono: KeyRound, tono: '#6d28d9', titulo: 'Llave digital', texto: 'Comparte el Garage con quien tú quieras, con PIN o con un QR.' },
      { Icono: Tags, tono: '#8f1d35', titulo: 'Véndelo mejor', texto: 'Publica el aviso con los datos que tu Garage ya tiene.' },
      { Icono: MessagesSquare, tono: '#0b74c9', titulo: 'Repuestín mecánico', texto: 'Pregúntale por un ruido, una luz o un repuesto de tu auto.' },
    ],
    planes: [
      { codigo: 'GARAGE', nombre: 'Plan Garage', lema: 'Para cuidar tu auto', precio: null, destacado: true, incluye: ['Salud y piezas de tu auto', 'Documentos e historial', 'Llave digital para compartir', 'Repuestín, tu mecánico de consulta'] },
    ],
    popup: {
      titulo: '¿Tienes auto? ¡Yo te ayudo a cuidarlo!',
      texto: 'Con tu Garage sabes qué pieza toca cambiar y tienes sus papeles a mano.',
      puntos: ['Tu auto en 3D, pieza por pieza', 'Avisos de mantención', 'Papeles e historial al día'],
    },
  },
};

export const esMuestra = ({ planes }) => planes.some((p) => p.precio == null);
