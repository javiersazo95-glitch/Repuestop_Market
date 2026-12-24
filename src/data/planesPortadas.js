/** Portada, fotos y funciones de cada perfil en la página de planes. Los planes y sus precios están en `planes.js`. */
import { BellRing, Boxes, CalendarCheck, FileClock, HandCoins, Inbox, KeyRound, MapPin, MessagesSquare, RectangleEllipsis, ScanSearch, ShieldCheck, Store, Tags, Wrench } from 'lucide-react';
import { ROUTES, profilePath } from '../routes/paths';
import { DEFAULT_STORE_COVER } from '../services/adapters';

export const MARCA_PERFIL = {
  tiendas: {
    perfilServidor: 'TIENDA', foto: DEFAULT_STORE_COVER, fotoAlt: 'Una casa de repuestos con sus productos a la vista', fotoFoco: '60% 50%',
    ventajasTitulo: 'Todo lo que necesitas para vender más',
    ventajas: [
      { Icono: Store, tono: '#0F4EC2', titulo: 'Tu tienda online', texto: 'Publica tu catálogo y compártelo con un enlace o un QR.' },
      { Icono: RectangleEllipsis, tono: '#d9480f', titulo: 'Te buscan por patente', texto: 'El comprador ve solo lo compatible con su vehículo.' },
      { Icono: ShieldCheck, tono: '#0e7a4b', titulo: 'Pagos con respaldo', texto: 'Pago con Flow, retiro por transferencia y mediación.' },
    ],
  },
  talleres: {
    perfilServidor: 'TALLER', foto: '/taller_cover.webp', fotoAlt: 'Un taller mecánico con autos en los elevadores', fotoFoco: '0% 50%', local: '/about-assets/mecanico-taller.webp',
    ventajasTitulo: 'Todo para llenar tu agenda',
    ventajas: [
      { Icono: MapPin, tono: '#d9480f', titulo: 'Te encuentran cerca', texto: 'Por comuna y por la marca de su vehículo.' },
      { Icono: CalendarCheck, tono: '#0e7a4b', titulo: 'Reservas en línea', texto: 'El cliente pide hora y tú la confirmas.' },
      { Icono: Wrench, tono: '#0F4EC2', titulo: 'Fallas por diagnosticar', texto: 'Compradores describen su problema y tú los orientas.' },
    ],
  },
  automotora: {
    clave: 'automotora', perfilServidor: 'AUTOMOTORA', etiqueta: 'Automotoras', detalle: 'Vendo vehículos', ruta: ROUTES.benefitsDealers,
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
    popup: {
      titulo: '¿Tienes una automotora? ¡Mostremos tu flota!',
      texto: 'Publica tus autos, recibe ofertas y responde todo desde un solo panel.',
      puntos: ['Tu flota y tus avisos en un lugar', 'Preguntas y ofertas en tu bandeja', 'Perfil público con tu marca'],
    },
  },
  garage: {
    clave: 'garage', perfilServidor: 'GARAGE', etiqueta: 'Garage', detalle: 'Cuido mi auto', ruta: ROUTES.benefitsGarage,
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
    popup: {
      titulo: '¿Tienes auto? ¡Yo te ayudo a cuidarlo!',
      texto: 'Con tu Garage sabes qué pieza toca cambiar y tienes sus papeles a mano.',
      puntos: ['Tu auto en 3D, pieza por pieza', 'Avisos de mantención', 'Papeles e historial al día'],
    },
  },
};
